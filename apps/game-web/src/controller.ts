import {
  stableId,
  type AiSceneArbitrationRequest,
  type CampaignActionEvidencePort,
  type Clock,
  type SaveSlotId,
  type WorldAiPort,
  type NarrativeSummaryPort,
  type WorldSavePort,
} from '@longzhong/contracts';
import {
  createCampaignWorldRuntime,
  type Act3WorldInteractionStep,
  type Act3WorldRuntimeView,
  type Act3WorldSaveSlotSummary,
  type Act3WorldStep,
} from '@longzhong/game-runtime';

import { worldInputKindFor, type PlayerInputMode } from './player-input-mode';
import { WorldCommitRejectedError } from './world-error-message';

export type CommandIdFactory = () => string;
export type RequestIdFactory = () => string;
export type WorldBeatProgress = (view: Act3WorldRuntimeView) => void | Promise<void>;

export interface Act3WorldControllerResult {
  readonly view: Act3WorldRuntimeView;
  readonly evolved: boolean;
}

export class CampaignWorldController {
  private readonly runtime;

  constructor(
    savePort: WorldSavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory,
    private readonly aiPort: WorldAiPort,
    private readonly summaryPort?: NarrativeSummaryPort,
    private readonly evidencePort?: CampaignActionEvidencePort,
  ) {
    this.runtime = createCampaignWorldRuntime({ savePort, clock });
  }

  async settleAct(signal?: AbortSignal) {
    await this.runtime.settleAct();
    const request = this.runtime.recapRequest();
    if (this.summaryPort === undefined) return this.runtime.failRecap(request.actId!);
    try {
      const response = await this.summaryPort.summarize(request, signal);
      return await this.runtime.commitRecap(request, response);
    } catch {
      return await this.runtime.failRecap(request.actId!);
    }
  }

  /** Starts an isolated mini-game run. This method does not call any AI port. */
  launchMiniGame(request: unknown) {
    return this.runtime.issueMiniGame(request);
  }

  /** Commits a host result through the deterministic domain settlement path. */
  commitMiniGameResult(result: unknown) {
    return this.runtime.completeMiniGame(result);
  }

  /** Settles a player-confirmed abandonment as a deterministic failed run. */
  abandonMiniGame(runId: string) {
    return this.runtime.abandonMiniGame(runId);
  }

  cancelMiniGame(runId: string, status: 'cancelled' | 'technical_failed' = 'cancelled') {
    return this.runtime.stopMiniGame(runId, status);
  }

  async retryRecap(actId?: string, signal?: AbortSignal) {
    const request = this.runtime.recapRequest(actId);
    if (this.summaryPort === undefined) return this.runtime.failRecap(request.actId!);
    try {
      const response = await this.summaryPort.summarize(request, signal);
      return await this.runtime.commitRecap(request, response);
    } catch {
      return await this.runtime.failRecap(request.actId!);
    }
  }

  enterNextAct() {
    return this.runtime.enterNextAct();
  }

  async generateBiography(signal?: AbortSignal) {
    if (this.summaryPort === undefined) return this.runtime.failBiography();
    const request = this.runtime.biographyRequest();
    try {
      const response = await this.summaryPort.summarize(request, signal);
      return await this.runtime.commitBiography(request, response);
    } catch {
      return await this.runtime.failBiography();
    }
  }

  listSlots(): Promise<readonly Act3WorldSaveSlotSummary[]> {
    return this.runtime.listSlots();
  }

  startNew(slotId: SaveSlotId): Promise<Act3WorldRuntimeView> {
    return this.runtime.startNew(slotId);
  }

  load(slotId: SaveSlotId): Promise<Act3WorldRuntimeView> {
    return this.runtime.load(slotId);
  }

  deleteSlot(slotId: SaveSlotId): Promise<void> {
    return this.runtime.deleteSlot(slotId);
  }

  snapshot(): Act3WorldRuntimeView {
    return this.runtime.snapshot();
  }

  pause(): Promise<Act3WorldRuntimeView> {
    return this.runtime.pause();
  }

  resume(): Promise<Act3WorldRuntimeView> {
    return this.runtime.resume();
  }

  recordPlayerInput(
    playerText: string,
    inputMode: PlayerInputMode = 'speech',
  ): Promise<Act3WorldInteractionStep> {
    return this.runtime.submitPlayerInput(
      this.commandId(),
      playerText,
      this.requestId(),
      worldInputKindFor(inputMode),
    );
  }

  async runInteraction(
    arbitrationRequest: AiSceneArbitrationRequest,
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    const afterArbitration = await this.arbitrate(arbitrationRequest, signal);
    await onProgress?.(afterArbitration);
    await this.continueInteraction(onProgress, signal);
    return this.assessInteraction(arbitrationRequest.interactionId, onProgress, signal);
  }

  evolve(
    request: NonNullable<Act3WorldStep['request']>,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    return this.evolveAndContinue(request, undefined, signal);
  }

  async tick(
    elapsedMs: number,
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldControllerResult> {
    const previousRevision = this.runtime.snapshot().revision;
    const step = await this.runtime.tick(elapsedMs, this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    if (step.view.revision > previousRevision) await onProgress?.(step.view);
    return { view: await this.evolveAndContinue(step.request, onProgress, signal), evolved: true };
  }

  async openAct(onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    const step = await this.runtime.openAct(this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveAndContinue(step.request, onProgress, signal), evolved: true };
  }

  async retryEvolution(
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    await this.runtime.resume();
    await this.runtime.reconsiderSilentInteractionForRetry();
    const view = this.runtime.snapshot();
    if (view.action.pendingEvidenceInteractionId !== null) {
      return this.assessInteraction(view.action.pendingEvidenceInteractionId, onProgress, signal);
    }
    if (view.interactionStage === 'awaiting_arbitration') {
      return this.runInteraction(this.runtime.arbitrationFor(this.requestId()), onProgress, signal);
    }
    if (view.interactionStage !== null) {
      const continued = await this.continueInteraction(onProgress, signal);
      const interactionId = continued.action.pendingEvidenceInteractionId;
      return interactionId === null
        ? continued
        : this.assessInteraction(interactionId, onProgress, signal);
    }
    const opening = await this.runtime.openAct(this.requestId());
    if (opening.request !== null) {
      return this.evolveAndContinue(opening.request, onProgress, signal);
    }
    const step = await this.runtime.tick(0, this.requestId());
    if (step.request === null) return step.view;
    return this.evolveAndContinue(step.request, onProgress, signal);
  }

  private async evolveAndContinue(
    request: Parameters<WorldAiPort['evolveWorld']>[0],
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    const view = await this.evolveOnce(request, signal);
    await onProgress?.(view);
    return view.interactionStage === null ? view : this.continueInteraction(onProgress, signal);
  }

  private async continueInteraction(
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    for (let generated = 0; generated < 3; generated += 1) {
      const step = this.runtime.nextInteractionStep(this.requestId());
      if (step.request === null) return step.view;
      const view = await this.evolveOnce(step.request, signal);
      await onProgress?.(view);
      if (view.interactionStage === null) return view;
    }
    throw new Error('World interaction exceeded its bounded scene beat');
  }

  private async assessInteraction(
    interactionId: string,
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    if (this.evidencePort === undefined) {
      await this.runtime.pauseForAiFailure();
      throw new Error('Campaign action evidence service is unavailable');
    }
    const request = this.runtime.evidenceRequest(this.requestId(), interactionId);
    let response: Awaited<ReturnType<CampaignActionEvidencePort['assess']>>;
    try {
      response = await this.evidencePort.assess(request, signal);
    } catch (error) {
      if (!signal?.aborted) await this.runtime.pauseForAiFailure();
      throw error;
    }
    try {
      const view = await this.runtime.commitEvidence(request, response);
      await onProgress?.(view);
      return view;
    } catch (error) {
      if (!signal?.aborted) await this.runtime.pauseForAiFailure();
      throw error;
    }
  }

  private async arbitrate(
    request: AiSceneArbitrationRequest,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let response: Awaited<ReturnType<WorldAiPort['arbitrateScene']>>;
    try {
      response = await this.aiPort.arbitrateScene(request, signal);
    } catch (error) {
      if (!signal?.aborted) await this.runtime.pauseForAiFailure();
      throw error;
    }
    try {
      return await this.runtime.commitArbitration(request, response);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new WorldCommitRejectedError(error);
    }
  }

  private async evolveOnce(
    request: Parameters<WorldAiPort['evolveWorld']>[0],
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let response: Awaited<ReturnType<WorldAiPort['evolveWorld']>>;
    try {
      response = await this.aiPort.evolveWorld(request, signal);
    } catch (error) {
      if (!signal?.aborted) await this.runtime.pauseForAiFailure();
      throw error;
    }
    try {
      return await this.runtime.commitEvolution(request, response);
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new WorldCommitRejectedError(error);
    }
  }
}

export { Act3WorldController } from './act3-world-controller';

export function createBrowserCommandId(): string {
  return stableId.command(`command.game-web.${crypto.randomUUID()}`);
}

export function createBrowserRequestId(): string {
  return stableId.request(`request.game-web.${crypto.randomUUID()}`);
}

export function createBrowserMiniGameRunId(): string {
  return stableId.run(`run.game-web.${crypto.randomUUID()}`);
}

export function createBrowserWorldSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.campaign.${nowMs.toString(36)}`);
}
