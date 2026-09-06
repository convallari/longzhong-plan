import type {
  CampaignMetricDelta,
  CampaignMetricId,
  MiniGameOutcome,
  NarrativeFactCategory,
} from '@longzhong/contracts';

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
 * A content-declared local encounter. These characters remain nearby rather than present until one
 * bounded action establishes them and requires the named responders to participate in that scene.
 */
export interface CampaignSceneHookEncounterDefinition {
  readonly characterIds: readonly string[];
  readonly requiredResponderCharacterIds: readonly string[];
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
  readonly encounter?: CampaignSceneHookEncounterDefinition;
  readonly attractorId?: string;
  readonly activation?: CampaignSceneHookActivationDefinition;
  readonly readerInterlude?: CampaignReaderInterludeDefinition;
  /** Optional independent-game entry. The hook remains playable through normal free input. */
  readonly miniGameScenarioId?: string;
}

export interface CampaignMiniGameStatRule {
  readonly kind: 'integer' | 'number' | 'boolean' | 'string';
  readonly min?: number;
  readonly max?: number;
}

export interface CampaignMiniGameScenarioDefinition {
  readonly scenarioId: string;
  readonly minigameId: string;
  readonly difficultyPresetId: string;
  readonly title: string;
  readonly description: string;
  readonly actId: string;
  readonly hookId: string;
  readonly primaryMetricId: CampaignMetricId | null;
  readonly allowedTags: readonly string[];
  readonly allowedStats: Readonly<Record<string, CampaignMiniGameStatRule>>;
  readonly outcomeBands: Readonly<{
    readonly failed: readonly [number, number];
    readonly partial: readonly [number, number];
    readonly success: readonly [number, number];
    readonly excellent: readonly [number, number];
  }>;
  /** Content chooses whether an outcome changes the primary metric; the domain applies it. */
  readonly outcomeDeltas: Readonly<Record<MiniGameOutcome, CampaignMetricDelta | null>>;
  readonly settlementPolicyId: string;
  readonly settlementVersion: number;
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
  /** Characters physically co-located with the player when the act begins. */
  readonly entryPresentCharacterIds: readonly string[];
  /** Full act roster, including characters who are established by a later declared encounter. */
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

export const sceneHook = (input: CampaignSceneHookDefinition): CampaignSceneHookDefinition => {
  const encounter = input.encounter;
  if (encounter === undefined) return input;
  if (encounter.characterIds.length === 0) {
    throw new TypeError(`Campaign hook encounter has no characters: ${input.hookId}`);
  }
  if (new Set(encounter.characterIds).size !== encounter.characterIds.length) {
    throw new TypeError(`Campaign hook encounter repeats a character: ${input.hookId}`);
  }
  if (encounter.characterIds.length > 2) {
    throw new TypeError(`Campaign hook encounter has too many characters: ${input.hookId}`);
  }
  if (encounter.characterIds.includes(input.ownerCharacterId)) {
    throw new TypeError(`Campaign hook encounter repeats its owner: ${input.hookId}`);
  }
  if (
    encounter.requiredResponderCharacterIds.length === 0 ||
    encounter.requiredResponderCharacterIds.some(
      (characterId) => !encounter.characterIds.includes(characterId),
    )
  ) {
    throw new TypeError(`Campaign hook encounter responders are invalid: ${input.hookId}`);
  }
  return input;
};

export const contributionSummaryCategory: NarrativeFactCategory = 'player_contribution';
