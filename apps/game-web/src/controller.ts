import {
  assertAiDialogueResponseMatchesRequest,
  parseAiDialogueStreamEvent,
  stableId,
  type AiPort,
  type Clock,
  type GameAction,
  type SavePort,
  type SaveSlotId,
  parseAiWorldEvolutionRequest,
  type WorldAiPort,
  type WorldSavePort,
} from '@longzhong/contracts';
import {
  buildFirstSliceDialogueRequest,
  buildGameActionForFreeText,
  buildGameActionForOption,
  createFirstSliceRuntime,
  matchFirstSliceInteractionCandidate,
  type FirstSliceAiExpression,
  type FirstSliceDispatchResult,
  type FirstSliceRuntimeOption,
  type FirstSliceRuntimeView,
  type FirstSliceSaveSlotSummary,
  type PresentationCursorPort,
  createAct3WorldRuntime,
  type Act3WorldRuntimeView,
  type Act3WorldSaveSlotSummary,
} from '@longzhong/game-runtime';

import { DisabledAiPort } from './ai/disabled-ai-port';
import { BrowserSaveError } from './storage/browser-save-error';

export type CommandIdFactory = () => string;
export type RequestIdFactory = () => string;

export interface PreparedInteraction {
  readonly option: FirstSliceRuntimeOption;
  readonly playerText: string;
}

export interface GeneratedExpression {
  readonly speakerName: string;
  readonly text: string;
  readonly emotion: string;
  readonly observableReaction: string;
  readonly transitionText: string | null;
}

export class GameWebController {
  private readonly runtime;
  private retryAction: GameAction | null = null;

  constructor(
    savePort: SavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory = createBrowserRequestId,
    private readonly aiPort: AiPort = new DisabledAiPort(),
    cursorPort?: PresentationCursorPort,
  ) {
    this.runtime = createFirstSliceRuntime({
      savePort,
      clock,
      ...(cursorPort === undefined ? {} : { cursorPort }),
    });
  }

  listSlots(): Promise<readonly FirstSliceSaveSlotSummary[]> {
    return this.runtime.listSlots();
  }

  startNew(slotId: SaveSlotId): Promise<FirstSliceRuntimeView> {
    this.discardPendingRetry();
    return this.runtime.startNew(slotId);
  }

  load(slotId: SaveSlotId): Promise<FirstSliceRuntimeView> {
    this.discardPendingRetry();
    return this.runtime.load(slotId);
  }

  deleteSlot(slotId: SaveSlotId): Promise<void> {
    return this.runtime.deleteSlot(slotId);
  }

  turnPage(direction: 'previous' | 'next'): Promise<FirstSliceRuntimeView> {
    return this.runtime.turnPage(direction);
  }

  dispatchOption(option: FirstSliceRuntimeOption): Promise<FirstSliceDispatchResult> {
    return this.dispatchRuntimeOption(option);
  }

  async prepareDraft(
    playerText: string,
    useAi: boolean,
    signal?: AbortSignal,
  ): Promise<PreparedInteraction> {
    const request = this.runtime.buildInteractionCandidateRequest(this.requestId(), playerText);
    let option: FirstSliceRuntimeOption | null = null;
    if (useAi) {
      const response = await this.aiPort.classifyInteraction(request, signal);
      option = matchFirstSliceInteractionCandidate(
        request,
        response,
        this.runtime.currentInteractionOptions(),
      );
    }
    option ??= this.runtime.snapshot().options.find((candidate) => candidate.fallback) ?? null;
    if (option === null) throw new Error('The current interaction has no safe free-text fallback');
    return { option, playerText };
  }

  classifyDraft(playerText: string, signal?: AbortSignal): Promise<PreparedInteraction> {
    return this.prepareDraft(playerText, true, signal);
  }

  dispatchPreparedInteraction(interaction: PreparedInteraction): Promise<FirstSliceDispatchResult> {
    return this.dispatchRuntimeAction(
      buildGameActionForFreeText(interaction.option, this.commandId(), interaction.playerText),
    );
  }

  async generateAmbientExpression(signal?: AbortSignal): Promise<GeneratedExpression | null> {
    const expression = this.runtime.buildAmbientExpression();
    if (expression === null) return null;
    const speakerName = this.runtime.snapshot().interaction.respondingCharacterName ?? '对方';
    return this.generateExpression(expression, speakerName, undefined, signal);
  }

  async generateExpression(
    expression: FirstSliceAiExpression,
    speakerName: string,
    playerText: string | undefined,
    signal?: AbortSignal,
  ): Promise<GeneratedExpression> {
    const request = buildFirstSliceDialogueRequest(expression, this.requestId(), playerText);
    let phase: 'initial' | 'started' | 'completed' = 'initial';
    let aggregate = '';
    let result: GeneratedExpression | null = null;
    for await (const input of this.aiPort.streamDialogue(request, signal)) {
      const event = parseAiDialogueStreamEvent(input);
      if (event.requestId !== request.requestId) {
        throw new TypeError('AI stream requestId mismatch');
      }
      if (event.type === 'start') {
        if (phase !== 'initial') throw new TypeError('AI stream has an invalid start event');
        phase = 'started';
        continue;
      }
      if (event.type === 'text_delta') {
        if (phase !== 'started') throw new TypeError('AI stream delta arrived outside the stream');
        aggregate += event.text;
        if (aggregate.length > request.maxCharacters) {
          throw new RangeError('AI stream exceeds request maxCharacters');
        }
        continue;
      }
      if (phase !== 'started') throw new TypeError('AI stream completed before start');
      const response = assertAiDialogueResponseMatchesRequest(request, event.response);
      if (aggregate !== response.line.text) {
        throw new TypeError('AI stream deltas do not match the validated response');
      }
      phase = 'completed';
      result = {
        speakerName,
        text: response.line.text,
        emotion: response.line.emotion,
        observableReaction: response.observableReaction,
        transitionText: response.transitionText,
      };
    }
    if (phase !== 'completed' || result === null) {
      throw new TypeError('AI stream ended without completion');
    }
    return result;
  }

  private async dispatchRuntimeOption(
    option: FirstSliceRuntimeOption,
  ): Promise<FirstSliceDispatchResult> {
    return this.dispatchRuntimeAction(buildGameActionForOption(option, this.commandId()));
  }

  private async dispatchRuntimeAction(action: GameAction): Promise<FirstSliceDispatchResult> {
    if (this.retryAction !== null) {
      throw new Error('Resolve the pending save retry before dispatching another action');
    }
    try {
      return await this.runtime.dispatch(action);
    } catch (error) {
      if (
        error instanceof BrowserSaveError &&
        (error.code === 'quota' || error.code === 'storage_unavailable')
      )
        this.retryAction = action;
      throw error;
    }
  }

  async retryPending(): Promise<FirstSliceDispatchResult> {
    const action = this.retryAction;
    if (action === null) throw new Error('There is no pending action to retry');
    const result = await this.runtime.dispatch(action);
    this.retryAction = null;
    return result;
  }

  hasPendingRetry(): boolean {
    return this.retryAction !== null;
  }

  discardPendingRetry(): void {
    this.retryAction = null;
  }
}

export interface Act3WorldControllerResult {
  readonly view: Act3WorldRuntimeView;
  readonly evolved: boolean;
}

export class Act3WorldController {
  private readonly runtime;

  constructor(
    savePort: WorldSavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory,
    private readonly aiPort: WorldAiPort,
  ) {
    this.runtime = createAct3WorldRuntime({ savePort, clock });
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

  async submitPlayerInput(
    playerText: string,
    signal?: AbortSignal,
  ): Promise<Act3WorldControllerResult> {
    const step = await this.runtime.submitPlayerInput(
      this.commandId(),
      playerText,
      this.requestId(),
    );
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveWithRepair(step.request, signal), evolved: true };
  }

  async tick(elapsedMs: number, signal?: AbortSignal): Promise<Act3WorldControllerResult> {
    const step = await this.runtime.tick(elapsedMs, this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveWithRepair(step.request, signal), evolved: true };
  }

  async continueScene(signal?: AbortSignal): Promise<Act3WorldControllerResult> {
    const step = await this.runtime.continueScene(this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveWithRepair(step.request, signal), evolved: true };
  }

  async retryEvolution(signal?: AbortSignal): Promise<Act3WorldRuntimeView> {
    await this.runtime.resume();
    const step = await this.runtime.tick(0, this.requestId());
    if (step.request === null) return step.view;
    return this.evolveWithRepair(step.request, signal);
  }

  private async evolveWithRepair(
    initialRequest: Parameters<WorldAiPort['evolveWorld']>[0],
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let request = initialRequest;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await this.aiPort.evolveWorld(request, signal);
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
        const feedback =
          error instanceof Error ? error.message.slice(0, 240) : 'unknown local validation error';
        request = parseAiWorldEvolutionRequest({
          ...replacement,
          constraints: [...replacement.constraints, `上一个提案未通过本地验证：${feedback}`],
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('World evolution retry exhausted');
  }
}

export function createBrowserCommandId(): string {
  return stableId.command(`command.game-web.${crypto.randomUUID()}`);
}

export function createBrowserRequestId(): string {
  return stableId.request(`request.game-web.${crypto.randomUUID()}`);
}

export function createBrowserSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.first-slice.${nowMs.toString(36)}`);
}

export function createBrowserWorldSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.world-act3.${nowMs.toString(36)}`);
}
