import {
  parseAiSceneArbitrationRequest,
  parseAiWorldEvolutionRequest,
  type AiSceneArbitrationRequest,
  type Clock,
  type SaveSlotId,
  type WorldAiPort,
  type WorldSavePort,
} from '@longzhong/contracts';
import {
  createAct3WorldRuntime,
  type Act3WorldInteractionStep,
  type Act3WorldRuntimeView,
  type Act3WorldSaveSlotSummary,
  type Act3WorldStep,
} from '@longzhong/game-runtime';

import type { CommandIdFactory, RequestIdFactory, WorldBeatProgress } from './controller';
import { worldRepairFeedback } from './controller';
import { worldInputKindFor, type PlayerInputMode } from './player-input-mode';

/** Sealed third-act controller retained as a regression baseline; production Web uses CampaignWorldController. */
export class Act3WorldController {
  private readonly runtime;
  private readonly savePort: WorldSavePort;

  constructor(
    savePort: WorldSavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory,
    private readonly aiPort: WorldAiPort,
  ) {
    this.savePort = savePort;
    this.runtime = createAct3WorldRuntime({ savePort, clock });
  }

  listSlots(): Promise<readonly Act3WorldSaveSlotSummary[]> {
    return this.runtime.listSlots();
  }
  listIncompatibleSlots(): Promise<readonly SaveSlotId[]> {
    const port = this.savePort as WorldSavePort & {
      listIncompatibleSlots?: () => Promise<readonly SaveSlotId[]>;
    };
    return port.listIncompatibleSlots?.() ?? Promise.resolve([]);
  }
  deleteIncompatibleSlot(slotId: SaveSlotId): Promise<void> {
    const port = this.savePort as WorldSavePort & {
      deleteIncompatible?: (slotId: SaveSlotId) => Promise<void>;
    };
    if (port.deleteIncompatible === undefined) {
      return Promise.reject(new Error('Incompatible save deletion is unavailable'));
    }
    return port.deleteIncompatible(slotId);
  }
  startNew(slotId: SaveSlotId) {
    return this.runtime.startNew(slotId);
  }
  load(slotId: SaveSlotId) {
    return this.runtime.load(slotId);
  }
  deleteSlot(slotId: SaveSlotId) {
    return this.runtime.deleteSlot(slotId);
  }
  snapshot() {
    return this.runtime.snapshot();
  }
  pause() {
    return this.runtime.pause();
  }
  resume() {
    return this.runtime.resume();
  }
  settleAct(): Promise<never> {
    return Promise.reject(new Error('Act3 baseline has no campaign recap'));
  }
  retryRecap(): Promise<never> {
    return Promise.reject(new Error('Act3 baseline has no campaign recap'));
  }
  enterNextAct(): Promise<never> {
    return Promise.reject(new Error('Act3 baseline cannot enter another act'));
  }
  generateBiography(): Promise<never> {
    return Promise.reject(new Error('Act3 baseline has no biography'));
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
    const afterArbitration = await this.arbitrateWithRepair(arbitrationRequest, signal);
    await onProgress?.(afterArbitration);
    return this.continueInteraction(onProgress, signal);
  }

  evolve(request: NonNullable<Act3WorldStep['request']>, signal?: AbortSignal) {
    return this.evolveAndContinue(request, undefined, signal);
  }

  async tick(elapsedMs: number, onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    const step = await this.runtime.tick(elapsedMs, this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveAndContinue(step.request, onProgress, signal), evolved: true };
  }

  async openAct(onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    if (this.runtime.snapshot().events.length > 0) {
      return { view: this.runtime.snapshot(), evolved: false };
    }
    return this.continueScene(onProgress, signal);
  }

  async continueScene(onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    const step = await this.runtime.continueScene(this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveAndContinue(step.request, onProgress, signal), evolved: true };
  }

  async retryEvolution(onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    await this.runtime.resume();
    await this.runtime.reconsiderSilentInteractionForRetry();
    const view = this.runtime.snapshot();
    if (view.interactionStage === 'awaiting_arbitration') {
      return this.runInteraction(this.runtime.arbitrationFor(this.requestId()), onProgress, signal);
    }
    if (view.interactionStage !== null) return this.continueInteraction(onProgress, signal);
    if (view.events.length === 0) return (await this.openAct(onProgress, signal)).view;
    const step = await this.runtime.tick(0, this.requestId());
    if (step.request === null) return step.view;
    return this.evolveAndContinue(step.request, onProgress, signal);
  }

  private async evolveAndContinue(
    request: Parameters<WorldAiPort['evolveWorld']>[0],
    onProgress?: WorldBeatProgress,
    signal?: AbortSignal,
  ) {
    const view = await this.evolveWithRepair(request, signal);
    await onProgress?.(view);
    return view.interactionStage === null ? view : this.continueInteraction(onProgress, signal);
  }

  private async continueInteraction(onProgress?: WorldBeatProgress, signal?: AbortSignal) {
    for (let generated = 0; generated < 3; generated += 1) {
      const step = this.runtime.nextInteractionStep(this.requestId());
      if (step.request === null) return step.view;
      const view = await this.evolveWithRepair(step.request, signal);
      await onProgress?.(view);
      if (view.interactionStage === null) return view;
    }
    throw new Error('World interaction exceeded its bounded scene beat');
  }

  private async arbitrateWithRepair(initial: AiSceneArbitrationRequest, signal?: AbortSignal) {
    let request = initial;
    for (let attempt = 0; attempt < 2; attempt += 1) {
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
        if (attempt === 1) {
          await this.runtime.pauseForAiFailure();
          throw error;
        }
        await this.runtime.resume();
        request = parseAiSceneArbitrationRequest({
          ...this.runtime.arbitrationFor(this.requestId()),
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('Scene arbitration retry exhausted');
  }

  private async evolveWithRepair(
    initial: Parameters<WorldAiPort['evolveWorld']>[0],
    signal?: AbortSignal,
  ) {
    let request = initial;
    for (let attempt = 0; attempt < 2; attempt += 1) {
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
        if (attempt === 1) {
          await this.runtime.pauseForAiFailure();
          throw error;
        }
        await this.runtime.resume();
        const replacement = this.runtime.requestFor(
          request.actor.characterId,
          this.requestId(),
          request.playerInput,
        );
        request = parseAiWorldEvolutionRequest({
          ...replacement,
          constraints: [...replacement.constraints, worldRepairFeedback(request, error)],
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('World evolution retry exhausted');
  }
}
