import { ACT1_CAMPAIGN_MEDIA } from './campaign-media/act1';
import { ACT2_CAMPAIGN_MEDIA } from './campaign-media/act2';
import { ACT3_CAMPAIGN_MEDIA } from './campaign-media/act3';
import { ACT4_CAMPAIGN_MEDIA } from './campaign-media/act4';
import { ACT5_CAMPAIGN_MEDIA } from './campaign-media/act5';
import { ACT6_CAMPAIGN_MEDIA } from './campaign-media/act6';
import type { CampaignMediaDefinition } from './campaign-media/types';

export type {
  CampaignMediaDefinition,
  CampaignMediaLayout,
  CampaignMediaPlacement,
  CampaignMediaRole,
  CampaignStrategyBackdrop,
} from './campaign-media/types';

export const SIX_ACT_CAMPAIGN_MEDIA: readonly CampaignMediaDefinition[] = [
  ...ACT1_CAMPAIGN_MEDIA,
  ...ACT2_CAMPAIGN_MEDIA,
  ...ACT3_CAMPAIGN_MEDIA,
  ...ACT4_CAMPAIGN_MEDIA,
  ...ACT5_CAMPAIGN_MEDIA,
  ...ACT6_CAMPAIGN_MEDIA,
];

export function campaignMediaForAct(actId: string): readonly CampaignMediaDefinition[] {
  return SIX_ACT_CAMPAIGN_MEDIA.filter((item) => item.actId === actId);
}
