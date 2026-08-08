import type { ActionId, GameAction, GameState } from '@longzhong/contracts';

import { commitTransition, unchangedDecision } from '../transition';
import { ACT3_RULE_ENTRIES } from './rules-act3';
import { ACT4_RULE_ENTRIES } from './rules-act4';

const RULES = new Map([...ACT3_RULE_ENTRIES, ...ACT4_RULE_ENTRIES]);

export const firstSliceRuleActionIds: readonly ActionId[] = [...RULES.keys()];

function hasActionId(action: GameAction): action is GameAction & { readonly actionId: ActionId } {
  return 'actionId' in action;
}

export function decideFirstSliceAction(state: GameState, action: GameAction) {
  if (state.processedCommandIds.includes(action.clientActionId)) {
    return unchangedDecision(state, true);
  }
  if (!hasActionId(action) || state.consumedActionIds.includes(action.actionId)) {
    return unchangedDecision(state, false);
  }
  const rule = RULES.get(action.actionId);
  const spec = rule?.(state, action) ?? null;
  if (spec === null) return unchangedDecision(state, false);
  return commitTransition(state, action, spec);
}
