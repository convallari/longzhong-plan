import type { NarrativeFactCategory } from '@longzhong/contracts';

export interface CampaignReaderInterludeDefinition {
  readonly actionTag: string;
  readonly beats: readonly string[];
  readonly factEffects: Readonly<Record<string, boolean | string>>;
}

export interface CampaignGroundedFactDefinition {
  readonly factId: string;
  readonly summary: string;
}

export interface CampaignGroundedInferenceDefinition {
  readonly inferenceId: string;
  readonly summary: string;
  readonly basisFactIds: readonly string[];
  readonly supportedWhenFactId?: string;
}

/**
 * Separates established observations from professional inference without enumerating possible
 * player answers. A closed boundary prevents prose generation from inventing decisive observations;
 * later structured events may authorize additional facts without changing this contract.
 */
export interface CampaignSceneGroundingDefinition {
  readonly observationPolicy: 'closed_until_authorized';
  readonly establishedFacts: readonly CampaignGroundedFactDefinition[];
  readonly supportedInferences: readonly CampaignGroundedInferenceDefinition[];
  readonly unresolvedQuestions: readonly string[];
}

/**
 * State predicates that make a hook relevant or make its dramatic window expire. These are
 * world-state boundaries, never a list of phrases or actions the player must guess.
 */
export interface CampaignSceneHookActivationDefinition {
  readonly factIds?: readonly string[];
  readonly attractorIds?: readonly string[];
  readonly untilFactIds?: readonly string[];
  readonly untilAttractorIds?: readonly string[];
}

/**
 * An authored source of tension that the world may activate. It does not prescribe a solution,
 * fixed result, scene title or mandatory checklist step. The serialized campaign state keeps the
 * older opportunity field names for Save v8 compatibility, but their values are stable hook ids.
 */
export interface CampaignSceneHookDefinition {
  readonly hookId: string;
  readonly sceneId: string;
  readonly locationId: string;
  readonly tension: string;
  readonly stakes: readonly string[];
  readonly authorityBoundary: string;
  readonly ownerCharacterId: string;
  readonly isRemediation: boolean;
  readonly participation?: 'ambient' | 'player_owned';
  readonly premise?: readonly string[];
  readonly grounding?: CampaignSceneGroundingDefinition;
  readonly attractorId?: string;
  readonly activation?: CampaignSceneHookActivationDefinition;
  readonly readerInterlude?: CampaignReaderInterludeDefinition;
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

export interface CampaignActDefinition {
  readonly actId: string;
  readonly ordinal: number;
  readonly label: string;
  readonly title: string;
  readonly entrySceneId: string;
  readonly entryLocationId: string;
  readonly participantCharacterIds: readonly string[];
  readonly locations: readonly CampaignLocationDefinition[];
  readonly hooks: readonly CampaignSceneHookDefinition[];
  readonly exitAttractorId: string;
  readonly milestoneText: string;
  readonly publicEvaluationOwnerId: string;
  readonly entryDutyId: string;
  readonly entryAssignment: CampaignActEntryAssignmentContent;
  readonly settlement: CampaignActSettlementContent;
}

export const sceneHook = (input: CampaignSceneHookDefinition): CampaignSceneHookDefinition => input;

export const contributionSummaryCategory: NarrativeFactCategory = 'player_contribution';
