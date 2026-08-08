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
} from '@longzhong/contracts';
import { parseDomainEvent, parseGameState } from '@longzhong/contracts';

export interface TransitionSpec {
  readonly eventType: string;
  readonly payload: JsonValue;
  readonly factChanges?: Readonly<Record<string, JsonValue>>;
  readonly actId?: ActId;
  readonly sceneId?: SceneId;
  readonly aiCue?: AiCue | null;
  readonly transform?: (
    nextState: GameState,
    event: DomainEvent,
    sourceState: GameState,
  ) => GameState;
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
  const transformed = spec.transform?.(base, event, state) ?? base;
  const nextState = parseGameState(transformed);

  return {
    accepted: true,
    state: nextState,
    events: [event],
    aiCue: spec.aiCue ?? null,
  };
}
