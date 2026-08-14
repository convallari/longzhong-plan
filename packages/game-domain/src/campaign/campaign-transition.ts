import { SIX_ACT_CAMPAIGN_DEFINITIONS } from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

import { SIX_ACT_WORLD_ADAPTERS } from './act-world-adapter';

export function enterNextCampaignAct(state: WorldState): WorldState {
  const index = SIX_ACT_CAMPAIGN_DEFINITIONS.findIndex(
    (definition) => definition.actId === state.actId,
  );
  if (index < 0) throw new RangeError('Current campaign act is unknown');
  const summary = state.campaign.actSummaries.find((item) => item.actId === state.actId);
  if (summary === undefined) throw new Error('Current act must settle before transition');
  if (summary.status === 'pending') {
    throw new Error('Current act recap must be written or explicitly marked failed');
  }
  const next = SIX_ACT_CAMPAIGN_DEFINITIONS[index + 1];
  if (next === undefined) throw new Error('Campaign has no next act');
  return SIX_ACT_WORLD_ADAPTERS.get(next.actId).enter(state);
}
