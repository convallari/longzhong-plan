import { FIRST_SLICE_CONTENT_VERSION } from '@longzhong/chapter-content';
import {
  AI_INTENT_CONTRACT_VERSION,
  migrateSaveEnvelope,
  parseAiIntentCandidateRequest,
  parseGameAction,
  parseSaveEnvelope,
  stableId,
  type Clock,
  type AiIntentCandidateRequest,
  type GameAction,
  type SaveEnvelope,
  type SavePort,
  type SaveSlotId,
} from '@longzhong/contracts';
import { createFirstSliceInitialState, decideFirstSliceAction } from '@longzhong/game-domain';
import { FIRST_SLICE_FACT_IDS } from '@longzhong/game-domain';

import { projectFirstSliceView } from './presentation';
import type {
  FirstSliceDispatchResult,
  FirstSliceAiExpression,
  FirstSliceRuntimeView,
  FirstSliceSaveSlotSummary,
} from './types';

export interface FirstSliceRuntimeDependencies {
  readonly savePort: SavePort;
  readonly clock: Clock;
}

function validateCompatibility(save: SaveEnvelope, requestedSlotId: SaveSlotId): void {
  if (save.slotId !== requestedSlotId) {
    throw new TypeError(
      `Save slot mismatch: requested ${requestedSlotId}, received ${save.slotId}`,
    );
  }
  if (save.contentVersion !== FIRST_SLICE_CONTENT_VERSION) {
    throw new RangeError(
      `First-slice runtime requires ${FIRST_SLICE_CONTENT_VERSION}; received ${save.contentVersion}`,
    );
  }
  if (save.state.chapterId !== 'longzhong') {
    throw new TypeError(`First-slice runtime cannot load chapter ${save.state.chapterId}`);
  }
  projectFirstSliceView(save.state);
}

export class FirstSliceRuntime {
  private envelope: SaveEnvelope | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly dependencies: FirstSliceRuntimeDependencies) {}

  snapshot(): FirstSliceRuntimeView {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    return projectFirstSliceView(this.envelope.state);
  }

  buildIntentCandidateRequest(
    requestIdInput: unknown,
    playerText: string,
  ): AiIntentCandidateRequest {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const state = this.envelope.state;
    const view = projectFirstSliceView(this.envelope.state);
    const allowedIntents = view.options.flatMap((option) =>
      option.kind === 'intent' && option.selectionId !== null
        ? [
            {
              intentId: stableId.intent(option.selectionId),
              label: option.label,
              description: option.summary ?? option.label,
            },
          ]
        : [],
    );
    if (allowedIntents.length === 0 || view.freeText === null) {
      throw new Error('The current first-slice scene does not accept AI intent classification');
    }
    const visibleFacts = [
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
    ].map((factId) => {
      const value = state.confirmedFacts[factId];
      if (value === undefined) throw new Error(`AI intent context requires ${factId}`);
      return { key: factId, value, disclosure: 'confirmed_result' as const };
    });
    return parseAiIntentCandidateRequest({
      contractVersion: AI_INTENT_CONTRACT_VERSION,
      requestId: stableId.request(requestIdInput),
      chapterId: state.chapterId,
      actId: state.actId,
      sceneId: state.sceneId,
      speakerId: 'zhang-fei',
      playerText,
      allowedIntents,
      visibleFacts,
    });
  }

  async startNew(slotIdInput: unknown): Promise<FirstSliceRuntimeView> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      if ((await this.dependencies.savePort.read(slotId)) !== null) {
        throw new Error(`Save slot ${slotId} already exists`);
      }
      const now = this.dependencies.clock.nowMs();
      const envelope = parseSaveEnvelope({
        contractVersion: 2,
        slotId,
        contentVersion: FIRST_SLICE_CONTENT_VERSION,
        createdAtMs: now,
        updatedAtMs: now,
        state: createFirstSliceInitialState(FIRST_SLICE_CONTENT_VERSION),
      });
      const view = projectFirstSliceView(envelope.state);
      await this.dependencies.savePort.write(envelope);
      this.envelope = envelope;
      return view;
    });
  }

  async load(slotIdInput: unknown): Promise<FirstSliceRuntimeView> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      const raw = await this.dependencies.savePort.read(slotId);
      if (raw === null) throw new Error(`Save slot ${slotId} does not exist`);
      const envelope = migrateSaveEnvelope(raw);
      validateCompatibility(envelope, slotId);
      const view = projectFirstSliceView(envelope.state);
      this.envelope = envelope;
      return view;
    });
  }

  async listSlots(): Promise<readonly FirstSliceSaveSlotSummary[]> {
    return this.enqueue(async () => {
      const slotIds = await this.dependencies.savePort.listSlots();
      const summaries: FirstSliceSaveSlotSummary[] = [];
      for (const slotId of slotIds) {
        summaries.push(await this.summarizeSlot(slotId));
      }
      return summaries.sort((left, right) => {
        if (left.status !== right.status) return left.status === 'ready' ? -1 : 1;
        if (left.status === 'ready' && right.status === 'ready') {
          return right.updatedAtMs - left.updatedAtMs;
        }
        return left.slotId.localeCompare(right.slotId);
      });
    });
  }

  async deleteSlot(slotIdInput: unknown): Promise<void> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      await this.dependencies.savePort.delete(slotId);
      if (this.envelope?.slotId === slotId) this.envelope = null;
    });
  }

  async dispatch(input: unknown): Promise<FirstSliceDispatchResult> {
    const action = parseGameAction(input);
    return this.enqueue(() => this.dispatchParsed(action));
  }

  private async dispatchParsed(action: GameAction): Promise<FirstSliceDispatchResult> {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const previousView = projectFirstSliceView(this.envelope.state);
    const decision = decideFirstSliceAction(this.envelope.state, action);
    if (decision.events.length === 0) {
      return {
        status: decision.accepted ? 'already_applied' : 'rejected',
        view: previousView,
        savedAtMs: null,
        aiExpression: null,
      };
    }
    if (!('actionId' in action)) {
      throw new Error('First-slice eventful actions must declare an ActionId');
    }
    if (!previousView.options.some((option) => option.actionId === action.actionId)) {
      throw new Error(
        `Action ${action.actionId} was not available in the current presentation phase`,
      );
    }

    const nextView = projectFirstSliceView(decision.state);
    const now = Math.max(this.dependencies.clock.nowMs(), this.envelope.updatedAtMs + 1);
    const nextEnvelope = parseSaveEnvelope({
      ...this.envelope,
      updatedAtMs: now,
      state: decision.state,
    });
    await this.dependencies.savePort.write(nextEnvelope);
    this.envelope = nextEnvelope;

    return {
      status: 'applied',
      view: nextView,
      savedAtMs: now,
      aiExpression:
        decision.aiCue === null
          ? null
          : this.expressionFromCue(decision.aiCue, this.envelope.state, previousView),
    };
  }

  private expressionFromCue(
    cue: NonNullable<ReturnType<typeof decideFirstSliceAction>['aiCue']>,
    state: SaveEnvelope['state'],
    previousView: FirstSliceRuntimeView,
  ): FirstSliceAiExpression {
    const visibleFacts = cue.visibleFactIds.map((factId) => {
      const value = state.confirmedFacts[factId];
      if (value === undefined) throw new Error(`AI expression context requires ${factId}`);
      return {
        key: factId,
        value,
        disclosure:
          factId === FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent
            ? ('player_supplied' as const)
            : ('confirmed_result' as const),
      };
    });
    return {
      chapterId: state.chapterId,
      actId: state.actId,
      sceneId: previousView.sceneId,
      speakerId: cue.speakerId,
      intentId: cue.intentId,
      visibleFacts,
      maxCharacters: 140,
    };
  }

  private async summarizeSlot(slotId: SaveSlotId): Promise<FirstSliceSaveSlotSummary> {
    let raw: SaveEnvelope | null;
    try {
      raw = await this.dependencies.savePort.read(slotId);
    } catch {
      return { status: 'unavailable', slotId, reason: 'invalid' };
    }
    if (raw === null) return { status: 'unavailable', slotId, reason: 'missing' };
    let envelope: SaveEnvelope;
    try {
      envelope = migrateSaveEnvelope(raw);
    } catch {
      return { status: 'unavailable', slotId, reason: 'invalid' };
    }
    try {
      validateCompatibility(envelope, slotId);
    } catch {
      return { status: 'unavailable', slotId, reason: 'incompatible' };
    }
    const view = projectFirstSliceView(envelope.state);
    return {
      status: 'ready',
      slotId,
      createdAtMs: envelope.createdAtMs,
      updatedAtMs: envelope.updatedAtMs,
      actId: envelope.state.actId,
      sceneId: envelope.state.sceneId,
      sceneTitle: view.sceneTitle,
      sequence: envelope.state.sequence,
    };
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation, operation);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}

export function createFirstSliceRuntime(
  dependencies: FirstSliceRuntimeDependencies,
): FirstSliceRuntime {
  return new FirstSliceRuntime(dependencies);
}
