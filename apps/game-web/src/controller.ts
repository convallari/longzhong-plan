import {
  parseAiSceneArbitrationRequest,
  parseAiWorldEvolutionRequest,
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

export type CommandIdFactory = () => string;
export type RequestIdFactory = () => string;
export type WorldBeatProgress = (view: Act3WorldRuntimeView) => void | Promise<void>;

export function worldRepairFeedback(
  request: Parameters<WorldAiPort['evolveWorld']>[0],
  error: unknown,
): string {
  const message = error instanceof Error ? error.message : '';
  if (
    message.includes('not an approved scene actor') ||
    message.includes('dialogue speaker is not an approved scene actor')
  ) {
    const approvedSpeakerIds = [
      request.actor.characterId,
      ...(request.supportingActors ?? []).map((supporting) => supporting.actor.characterId),
    ];
    return `上一个提案让未获批准的人物直接开口。characterDialogue.speakerId只能使用本轮批准的在场人物：${approvedSpeakerIds.join('、')}。名单外人物可以被谈及，但不能在本轮直接发言；请保留原有现场行动，只修正说话人或改为无需虚构台词的可见旁白。`;
  }
  if (
    message.includes('without a followup') ||
    message.includes('followup capacity') ||
    message.includes('cannot request this followup')
  ) {
    return '上一个提案留下了需要在场人物当场回答的问题，却没有正确登记回答义务。若确实在提问，请从followup.eligibleCharacterIds中选择需要回答的人，按顺序写入responseRequiredFromCharacterIds且不超过maxNewResponses；若无需回答，请把本轮写成不等待他人回应也完整成立的陈述或行动。';
  }
  if (message.includes('history progression requires')) {
    return '互动钩子与历史节点分别验证。若只是回应、打算、拒绝、失败、受阻或需要澄清，请选择开放动作并返回对应scene结果；只有专用推进动作或显式映射当前节点的钩子形成worldActionResult/success时，本地才会提交历史推进。';
  }
  if (message.includes('player response wait')) {
    return '只有dialogue明确面对player、并且现场确实停下来等亲卫回答时，才能声明playerResponseExpectation=requested或duty_required；否则声明none。该等待不能与NPC跟进或required动作并存。';
  }
  if (message.includes('ask the player to wait again')) {
    return '亲卫已经错过上一项等待。本轮可以自然提及沉默，也可以由人物接管并继续现场，但playerResponseExpectation必须为none，不能再次让世界停在等待亲卫。';
  }
  if (message.includes('reserved') && message.includes('creation ID')) {
    return '上一个提案自行拼写了人物连续性ID。每类确有一项新变化时，只能原样使用continuityCreationIds中对应的非null ID；没有真实形成变化时返回空数组。';
  }
  if (message.includes('semantic validation failed')) {
    const instructions: string[] = [];
    const onlyAction = request.allowedActions.length === 1 ? request.allowedActions[0] : undefined;
    if (message.includes('required action')) {
      instructions.push(`形成动作说明要求的可见结果：${onlyAction?.description ?? '完成所选动作'}`);
    }
    if (message.includes('continuity') || message.includes('effect that was not allowed')) {
      instructions.push(
        '没有真实形成新的意图、承诺、未决事项或认知变化时，所有结构化变化数组返回空数组且relationshipAttitudeUpdate返回null',
      );
    }
    if (instructions.length > 0) {
      return `上一个提案同时存在以下问题，请一次全部修正：${instructions.join('；')}。`;
    }
  }
  if (error instanceof Error && error.message.includes('required action')) {
    const required = request.allowedActions.find(
      (action) => action.actionTag === request.allowedActions[0]?.actionTag,
    )?.description;
    return `上一个提案没有真正完成本轮唯一要求。必须使用worldActionResult/success，并在result中明确形成以下完整、可见结果：${required ?? '完成所选动作的现场结果'}；不能只写询问、叩门、等待、猜测、准备或打算。`;
  }
  if (
    error instanceof Error &&
    (error.message.includes('effect that was not allowed') ||
      error.message.includes('world effect is not allowed'))
  ) {
    return '本轮只需完成眼前的现场行动，不应额外新建人物意图、承诺、未决事项、知识、信念或关系变化。所有结构化变化数组必须为空，relationshipAttitudeUpdate必须为null。';
  }
  if (error instanceof Error && error.message.includes('continuity identifier')) {
    return '上一个提案凭空创建了不合法的人物连续性记录。本轮若没有真实形成新的意图、承诺或未决事项，请将相应更新全部返回空数组。';
  }
  const detail =
    error instanceof Error ? error.message.slice(0, 240) : 'unknown local validation error';
  return `上一个提案未通过本地验证：${detail}`;
}

export interface Act3WorldControllerResult {
  readonly view: Act3WorldRuntimeView;
  readonly evolved: boolean;
}

export class CampaignWorldController {
  private readonly runtime;
  private readonly savePort: WorldSavePort;

  constructor(
    savePort: WorldSavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory,
    private readonly aiPort: WorldAiPort,
    private readonly summaryPort?: NarrativeSummaryPort,
    private readonly evidencePort?: CampaignActionEvidencePort,
  ) {
    this.savePort = savePort;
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
    const afterArbitration = await this.arbitrateWithRepair(arbitrationRequest, signal);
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
    const view = await this.evolveWithRepair(request, signal);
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
      const view = await this.evolveWithRepair(step.request, signal);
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
    let lastError: unknown;
    for (let attempt = 0; attempt < 2; attempt += 1) {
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
        lastError = error;
        if (signal?.aborted) throw error;
        if (attempt === 0) await this.runtime.resume();
      }
    }
    await this.runtime.pauseForAiFailure();
    throw lastError;
  }

  private async arbitrateWithRepair(
    initialRequest: AiSceneArbitrationRequest,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let request = initialRequest;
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
        const replacement = this.runtime.arbitrationFor(this.requestId());
        request = parseAiSceneArbitrationRequest({
          ...replacement,
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('Scene arbitration retry exhausted');
  }

  private async evolveWithRepair(
    initialRequest: Parameters<WorldAiPort['evolveWorld']>[0],
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let request = initialRequest;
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
          constraints: [
            ...new Set([
              ...replacement.constraints,
              ...request.constraints,
              worldRepairFeedback(request, error),
            ]),
          ],
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('World evolution retry exhausted');
  }
}

export { Act3WorldController } from './act3-world-controller';

export function createBrowserCommandId(): string {
  return stableId.command(`command.game-web.${crypto.randomUUID()}`);
}

export function createBrowserRequestId(): string {
  return stableId.request(`request.game-web.${crypto.randomUUID()}`);
}

export function createBrowserWorldSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.campaign.${nowMs.toString(36)}`);
}
