import type { ActionId, GameAction, GameState } from '@longzhong/contracts';

import type { TransitionSpec } from '../transition';

export type FirstSliceRule = (state: GameState, action: GameAction) => TransitionSpec | null;

export type FirstSliceRuleEntries = readonly (readonly [ActionId, FirstSliceRule])[];
