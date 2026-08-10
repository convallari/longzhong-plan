import { FIRST_SLICE_CONTENT_VERSION, type ContentSpreadId } from '@longzhong/chapter-content';
import {
  AI_INTERACTION_CONTRACT_VERSION,
  migrateSaveEnvelope,
  parseAiInteractionCandidateRequest,
  parseGameAction,
  parseSaveEnvelope,
  stableId,
  type AiInteractionCandidateRequest,
  type Clock,
  type GameAction,
  type SaveEnvelope,
  type SavePort,
  type SaveSlotId,
} from '@longzhong/contracts';
import {
  FIRST_SLICE_FACT_IDS,
  createFirstSliceInitialState,
  decideFirstSliceAction,
} from '@longzhong/game-domain';

import {
  eligibleFirstSlicePhases,
  firstSpreadIdForState,
  projectFirstSliceInteractionOptions,
  projectFirstSliceView,
} from './presentation';
import {
  MemoryPresentationCursorPort,
  parseFirstSlicePresentationCursor,
} from './presentation-cursor';
import type {
  FirstSliceAiExpression,
  FirstSliceDispatchResult,
  FirstSlicePresentationCursor,
  FirstSliceRuntimeView,
  FirstSliceSaveSlotSummary,
  PresentationCursorPort,
} from './types';
import { PRESENTATION_CURSOR_SCHEMA_VERSION } from './types';
import { speakerContextForAi, visibleFactForAi } from './speaker-context';

export interface FirstSliceRuntimeDependencies {
  readonly savePort: SavePort;
  readonly clock: Clock;
  readonly cursorPort?: PresentationCursorPort;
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

function cursorFor(
  envelope: SaveEnvelope,
  spreadId: ContentSpreadId,
): FirstSlicePresentationCursor {
  return {
    schemaVersion: PRESENTATION_CURSOR_SCHEMA_VERSION,
    slotId: envelope.slotId,
    contentVersion: envelope.contentVersion,
    sceneId: envelope.state.sceneId,
    spreadId,
  };
}

export class FirstSliceRuntime {
  private envelope: SaveEnvelope | null = null;
  private spreadId: ContentSpreadId | null = null;
  private queue: Promise<void> = Promise.resolve();
  private readonly cursorPort: PresentationCursorPort;

  constructor(private readonly dependencies: FirstSliceRuntimeDependencies) {
    this.cursorPort = dependencies.cursorPort ?? new MemoryPresentationCursorPort();
  }

  snapshot(): FirstSliceRuntimeView {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    return projectFirstSliceView(this.envelope.state, this.spreadId ?? undefined);
  }

  currentInteractionOptions() {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const view = this.snapshot();
    const phase = eligibleFirstSlicePhases(this.envelope.state).find(
      (candidate) => candidate.spreadId === view.pagination.spreadId,
    );
    if (phase === undefined) throw new Error('Current first-slice spread is unavailable');
    return projectFirstSliceInteractionOptions(this.envelope.state, phase);
  }

  buildInteractionCandidateRequest(
    requestIdInput: unknown,
    playerText: string,
  ): AiInteractionCandidateRequest {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const state = this.envelope.state;
    const view = this.snapshot();
    if (view.interaction.freeText === null) {
      throw new Error('The current page does not accept free interaction');
    }
    const allowedCandidates = this.currentInteractionOptions()
      .filter((option) => option.kind !== 'continue')
      .map((option) => ({
        candidateId: option.candidateId,
        kind: option.kind === 'continue' ? ('action' as const) : option.kind,
        label: option.label,
        description: option.summary ?? option.label,
      }));
    if (allowedCandidates.length === 0) {
      throw new Error('The current page has no classifiable interaction candidate');
    }
    const phase = eligibleFirstSlicePhases(state).find(
      (candidate) => candidate.spreadId === view.pagination.spreadId,
    );
    const speakerId = phase?.interactionWindow.audibleSpeakerIds[0];
    if (speakerId === undefined)
      throw new Error('Free interaction requires a responding character');
    return parseAiInteractionCandidateRequest({
      contractVersion: AI_INTERACTION_CONTRACT_VERSION,
      requestId: stableId.request(requestIdInput),
      chapterId: state.chapterId,
      actId: state.actId,
      sceneId: state.sceneId,
      speakerId,
      playerText,
      allowedCandidates,
      visibleFacts: this.visibleFactsForAi(state),
      speakerContext: speakerContextForAi(state, stableId.character(speakerId)),
    });
  }

  buildAmbientExpression(): FirstSliceAiExpression | null {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const state = this.envelope.state;
    const view = this.snapshot();
    const phase = eligibleFirstSlicePhases(state).find(
      (candidate) => candidate.spreadId === view.pagination.spreadId,
    );
    const idle = phase?.interactionWindow.idle;
    const speakerId = phase?.interactionWindow.audibleSpeakerIds[0];
    if (
      idle === null ||
      idle === undefined ||
      idle.candidateId === null ||
      speakerId === undefined
    ) {
      return null;
    }
    const characterId = stableId.character(speakerId);
    return {
      chapterId: state.chapterId,
      actId: state.actId,
      sceneId: state.sceneId,
      speakerId: characterId,
      turnKind: 'ambient_idle',
      candidateId: idle.candidateId,
      visibleFacts: this.visibleFactsForAi(state),
      speakerContext: speakerContextForAi(state, characterId),
      maxCharacters: 100,
    };
  }

  private visibleFactsForAi(state: SaveEnvelope['state']) {
    const factIds = [
      FIRST_SLICE_FACT_IDS.thirdVisitStarted,
      FIRST_SLICE_FACT_IDS.playerApproachText,
      FIRST_SLICE_FACT_IDS.fireThreatRestrainedByGuanyu,
      FIRST_SLICE_FACT_IDS.noFire,
      FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent,
      FIRST_SLICE_FACT_IDS.playerZhangfeiText,
      FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin,
      FIRST_SLICE_FACT_IDS.gateDutyAction,
      FIRST_SLICE_FACT_IDS.playerDutyText,
      FIRST_SLICE_FACT_IDS.gateIncident,
      FIRST_SLICE_FACT_IDS.playerIncidentText,
    ];
    return factIds.flatMap((factId) => {
      const value = state.confirmedFacts[factId];
      if (value === undefined) return [];
      const playerSupplied =
        factId === FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent ||
        factId === FIRST_SLICE_FACT_IDS.playerApproachText ||
        factId === FIRST_SLICE_FACT_IDS.playerZhangfeiText ||
        factId === FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin ||
        factId === FIRST_SLICE_FACT_IDS.gateDutyAction ||
        factId === FIRST_SLICE_FACT_IDS.playerDutyText ||
        factId === FIRST_SLICE_FACT_IDS.playerIncidentText;
      return [
        visibleFactForAi(state, factId, playerSupplied ? 'player_supplied' : 'confirmed_result'),
      ];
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
      const spreadId = firstSpreadIdForState(envelope.state);
      const view = projectFirstSliceView(envelope.state, spreadId);
      await this.dependencies.savePort.write(envelope);
      this.envelope = envelope;
      this.spreadId = spreadId;
      await this.persistCursorBestEffort();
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
      const spreadId = await this.readCompatibleSpread(envelope);
      const view = projectFirstSliceView(envelope.state, spreadId);
      this.envelope = envelope;
      this.spreadId = view.pagination.spreadId;
      await this.persistCursorBestEffort();
      return view;
    });
  }

  private async readCompatibleSpread(envelope: SaveEnvelope): Promise<ContentSpreadId> {
    const fallback = firstSpreadIdForState(envelope.state);
    let raw: unknown | null;
    try {
      raw = await this.cursorPort.read(envelope.slotId);
    } catch {
      return fallback;
    }
    if (raw === null) return fallback;
    try {
      const cursor = parseFirstSlicePresentationCursor(raw);
      if (
        cursor.slotId !== envelope.slotId ||
        cursor.contentVersion !== envelope.contentVersion ||
        cursor.sceneId !== envelope.state.sceneId ||
        !eligibleFirstSlicePhases(envelope.state).some(
          (phase) => phase.spreadId === cursor.spreadId,
        )
      )
        return fallback;
      return cursor.spreadId;
    } catch {
      return fallback;
    }
  }

  async turnPage(direction: 'previous' | 'next'): Promise<FirstSliceRuntimeView> {
    return this.enqueue(async () => {
      if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
      const view = this.snapshot();
      const targetIndex = view.pagination.index + (direction === 'next' ? 1 : -1);
      const phases = eligibleFirstSlicePhases(this.envelope.state);
      const target = phases[targetIndex];
      if (target === undefined) return view;
      this.spreadId = target.spreadId;
      await this.persistCursorBestEffort();
      return this.snapshot();
    });
  }

  async listSlots(): Promise<readonly FirstSliceSaveSlotSummary[]> {
    return this.enqueue(async () => {
      const summaries = await Promise.all(
        (await this.dependencies.savePort.listSlots()).map((slotId) => this.summarizeSlot(slotId)),
      );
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
      try {
        await this.cursorPort.delete(slotId);
      } catch {
        // A stale reading cursor is harmless and will be rejected if the slot is reused.
      }
      if (this.envelope?.slotId === slotId) {
        this.envelope = null;
        this.spreadId = null;
      }
    });
  }

  async dispatch(input: unknown): Promise<FirstSliceDispatchResult> {
    const action = parseGameAction(input);
    return this.enqueue(() => this.dispatchParsed(action));
  }

  private async dispatchParsed(action: GameAction): Promise<FirstSliceDispatchResult> {
    if (this.envelope === null) throw new Error('First-slice runtime has not loaded a save');
    const previousView = this.snapshot();
    const decision = decideFirstSliceAction(this.envelope.state, action);
    if (decision.events.length === 0) {
      return {
        status: decision.accepted ? 'already_applied' : 'rejected',
        view: previousView,
        savedAtMs: null,
        aiExpression: null,
      };
    }
    if (!('actionId' in action)) throw new Error('Eventful actions must declare an ActionId');
    const selectedOption = this.currentInteractionOptions().find(
      (option) => option.actionId === action.actionId,
    );
    if (selectedOption === undefined) {
      throw new Error('That interaction is not available on the current page');
    }
    const nextSpreadId =
      decision.state.sceneId === this.envelope.state.sceneId
        ? previousView.pagination.spreadId
        : firstSpreadIdForState(decision.state);
    const nextView = projectFirstSliceView(decision.state, nextSpreadId);
    const now = Math.max(this.dependencies.clock.nowMs(), this.envelope.updatedAtMs + 1);
    const nextEnvelope = parseSaveEnvelope({
      ...this.envelope,
      updatedAtMs: now,
      state: decision.state,
    });
    await this.dependencies.savePort.write(nextEnvelope);
    this.envelope = nextEnvelope;
    this.spreadId = nextView.pagination.spreadId;
    await this.persistCursorBestEffort();
    return {
      status: 'applied',
      view: nextView,
      savedAtMs: now,
      aiExpression:
        decision.aiCue === null
          ? null
          : this.expressionFromCue(
              decision.aiCue,
              nextEnvelope.state,
              previousView,
              selectedOption.candidateId,
            ),
    };
  }

  private expressionFromCue(
    cue: NonNullable<ReturnType<typeof decideFirstSliceAction>['aiCue']>,
    state: SaveEnvelope['state'],
    previousView: FirstSliceRuntimeView,
    candidateId: FirstSliceAiExpression['candidateId'],
  ): FirstSliceAiExpression {
    const visibleFacts = cue.visibleFactIds.map((factId) =>
      visibleFactForAi(
        state,
        factId,
        factId === FIRST_SLICE_FACT_IDS.confirmedZhangfeiIntent ||
          factId === FIRST_SLICE_FACT_IDS.playerClaimedFutureOrigin ||
          factId === FIRST_SLICE_FACT_IDS.playerApproachText ||
          factId === FIRST_SLICE_FACT_IDS.playerZhangfeiText ||
          factId === FIRST_SLICE_FACT_IDS.playerDutyText ||
          factId === FIRST_SLICE_FACT_IDS.playerIncidentText
          ? 'player_supplied'
          : 'confirmed_result',
      ),
    );
    return {
      chapterId: state.chapterId,
      actId: state.actId,
      sceneId: previousView.sceneId,
      speakerId: cue.speakerId,
      turnKind: 'confirmed_action',
      candidateId,
      visibleFacts,
      speakerContext: speakerContextForAi(state, cue.speakerId),
      maxCharacters: 180,
    };
  }

  private async persistCursorBestEffort(): Promise<void> {
    if (this.envelope === null || this.spreadId === null) return;
    try {
      await this.cursorPort.write(cursorFor(this.envelope, this.spreadId));
    } catch {
      // The domain save remains valid; a later load safely falls back to the first spread.
    }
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
      validateCompatibility(envelope, slotId);
    } catch (error) {
      return {
        status: 'unavailable',
        slotId,
        reason: error instanceof RangeError ? 'incompatible' : 'invalid',
      };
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
