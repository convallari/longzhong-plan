import type { NarrativeFactCategory } from '@longzhong/contracts';

export interface CampaignReaderInterludeDefinition {
  readonly actionTag: string;
  readonly beats: readonly string[];
  readonly factEffects: Readonly<Record<string, boolean | string>>;
}

/**
 * A narrative context in which the player may act freely. It is not a checklist item and
 * contains no authored answer list. Player-owned opportunities cannot be consumed by autonomous
 * continuation; accepted evidence is recorded separately from scene progression.
 */
export interface CampaignSceneOpportunityDefinition {
  readonly opportunityId: string;
  readonly sceneId: string;
  readonly locationId: string;
  readonly title: string;
  readonly objective: string;
  readonly duty: string;
  readonly dutyBoundary: string;
  readonly ownerCharacterId: string;
  readonly isRemediation: boolean;
  readonly participation?: 'ambient' | 'player_owned';
  readonly arc?: 'judgment' | 'action' | 'echo';
  readonly scenePremise?: readonly string[];
  readonly completionAttractorId?: string;
  readonly readerInterlude?: CampaignReaderInterludeDefinition;
  readonly scenePrerequisiteFactIds?: readonly string[];
  readonly scenePrerequisiteAttractorIds?: readonly string[];
}

export interface CampaignLocationDefinition {
  readonly locationId: string;
  readonly label: string;
  readonly description: string;
  readonly tags: readonly string[];
}

export interface CampaignActSettlementContent {
  readonly kind: 'standard' | 'bowang';
  readonly dutyResultSourceId: string;
  readonly costSourceId: string;
  readonly publicVictorySourceId: string | null;
}

export interface CampaignActEntryAssignmentContent {
  readonly kind: 'default' | 'bowang_deterministic';
}

export type CampaignSceneHookId = 'act3_open_world_v6';

export interface CampaignActDefinition {
  readonly actId: string;
  readonly ordinal: number;
  readonly label: string;
  readonly title: string;
  readonly entrySceneId: string;
  readonly entryLocationId: string;
  readonly participantCharacterIds: readonly string[];
  readonly locations: readonly CampaignLocationDefinition[];
  readonly opportunities: readonly CampaignSceneOpportunityDefinition[];
  readonly exitAttractorId: string;
  readonly milestoneText: string;
  readonly publicEvaluationOwnerId: string;
  readonly entryDutyId: string;
  readonly entryAssignment: CampaignActEntryAssignmentContent;
  readonly settlement: CampaignActSettlementContent;
  readonly sceneHookId?: CampaignSceneHookId;
}

export const sceneOpportunity = (
  input: CampaignSceneOpportunityDefinition,
): CampaignSceneOpportunityDefinition => input;

export const contributionSummaryCategory: NarrativeFactCategory = 'player_contribution';
