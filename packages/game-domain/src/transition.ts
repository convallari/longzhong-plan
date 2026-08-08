import type {
  AiCue,
  DomainDecision,
  DomainEvent,
  GameAction,
  GameState,
  JsonValue,
  SceneId,
  ActId,
  ActionId,
  FactId,
  KnowledgeSource,
} from '@longzhong/contracts';
import { parseDomainEvent, parseGameState } from '@longzhong/contracts';

export interface TransitionSpec {
  readonly eventType: string;
  readonly payload: JsonValue;
  readonly factChanges?: Readonly<Record<string, JsonValue>>;
  readonly playerKnowledge?: readonly PlayerKnowledgeSpec[];
  readonly actId?: ActId;
  readonly sceneId?: SceneId;
  readonly aiCue?: AiCue | null;
  readonly transform?: (
    nextState: GameState,
    event: DomainEvent,
    sourceState: GameState,
  ) => GameState;
}

export interface PlayerKnowledgeSpec {
  readonly factId: FactId;
  readonly source: KnowledgeSource;
}

export function unchangedDecision(state: GameState, accepted: boolean): DomainDecision {
  return { accepted, state, events: [], aiCue: null };
}

function eventId(eventType: string, sequence: number): string {
  return `event.${eventType}.${sequence}`;
}

export function commitTransition(
  state: GameState,
  action: GameAction & { readonly actionId: ActionId },
  spec: TransitionSpec,
): DomainDecision {
  const sequence = state.sequence + 1;
  const event = parseDomainEvent({
    eventId: eventId(spec.eventType, sequence),
    sequence,
    type: spec.eventType,
    payload: spec.payload,
  });
  const base: GameState = {
    ...state,
    actId: spec.actId ?? state.actId,
    sceneId: spec.sceneId ?? state.sceneId,
    confirmedFacts: { ...state.confirmedFacts, ...spec.factChanges },
    consumedActionIds: [...state.consumedActionIds, action.actionId],
    processedCommandIds: [...state.processedCommandIds, action.clientActionId],
    sequence,
  };
  const withPlayerKnowledge = appendPlayerKnowledge(base, event, spec.playerKnowledge ?? []);
  const transformed = spec.transform?.(withPlayerKnowledge, event, state) ?? withPlayerKnowledge;
  const nextState = parseGameState(transformed);

  return {
    accepted: true,
    state: nextState,
    events: [event],
    aiCue: spec.aiCue ?? null,
  };
}

function appendPlayerKnowledge(
  state: GameState,
  event: DomainEvent,
  specs: readonly PlayerKnowledgeSpec[],
): GameState {
  const missing = specs.filter(
    (spec, index) =>
      specs.findIndex((candidate) => candidate.factId === spec.factId) === index &&
      !state.knowledge.some(
        (record) => record.knower.kind === 'player' && record.factId === spec.factId,
      ),
  );
  if (missing.length === 0) return state;
  return {
    ...state,
    knowledge: [
      ...state.knowledge,
      ...missing.map((spec) => ({
        knower: { kind: 'player' as const },
        factId: spec.factId,
        source: spec.source,
        sourceEventId: event.eventId,
        acquiredSequence: event.sequence,
      })),
    ],
  };
}
