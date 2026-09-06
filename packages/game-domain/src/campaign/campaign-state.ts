import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_CHARACTER_CONTINUITY,
  SIX_ACT_CHARACTER_PROFILES,
  SIX_ACT_HISTORY_ATTRACTORS,
  type CampaignActDefinition,
} from '@longzhong/chapter-content';
import {
  WORLD_STATE_SCHEMA_VERSION,
  parseWorldState,
  type WorldCharacterMemoryDepth,
  type WorldCharacterState,
  type WorldState,
} from '@longzhong/contracts';

import { createAct3WorldInitialState } from '../world/act3-state';
import { campaignActEntryPresentIds } from './campaign-act-presence';

export const CAMPAIGN_WORLD_CONTENT_VERSION = 'campaign-six-act-002';

const ACT3_INITIAL_CHARACTER_LOCATIONS = new Map<string, string>(
  createAct3WorldInitialState().characterStates.map((character) => [
    character.characterId,
    character.locationId,
  ]),
);

function campaignLocations() {
  const act3 = createAct3WorldInitialState().locations;
  const all = [
    ...SIX_ACT_CAMPAIGN_DEFINITIONS.flatMap((definition) => definition.locations),
    ...act3,
  ];
  return all.filter(
    (location, index) =>
      all.findIndex((candidate) => candidate.locationId === location.locationId) === index,
  );
}

function memoryDepth(characterId: string): WorldCharacterMemoryDepth {
  if (
    ['liu-bei', 'xu-shu', 'zhuge-liang', 'guan-yu', 'zhang-fei', 'zhao-yun'].includes(characterId)
  ) {
    return 'core';
  }
  if (['longzhong-farmer', 'cottage-boy'].includes(characterId)) return 'transient';
  return 'supporting';
}

function entryLocation(characterId: string, definitions: readonly CampaignActDefinition[]): string {
  return (
    definitions.find((definition) => definition.participantCharacterIds.includes(characterId))
      ?.entryLocationId ??
    ACT3_INITIAL_CHARACTER_LOCATIONS.get(characterId) ??
    definitions[0]!.entryLocationId
  );
}

function entryIntentions(characterId: string, actId: string): readonly string[] {
  return (
    SIX_ACT_CHARACTER_CONTINUITY.find((entry) => entry.actId === actId)?.characters.find(
      (character) => character.characterId === characterId,
    )?.entryIntentions ?? []
  );
}

function campaignCharacter(
  characterId: string,
  definitions: readonly CampaignActDefinition[],
): WorldCharacterState {
  const initial = definitions[0]!;
  const intentions = entryIntentions(characterId, initial.actId);
  const entryPresentIds = campaignActEntryPresentIds(initial);
  const present = entryPresentIds.has(characterId);
  const initialTrust = characterId === 'liu-bei' ? 45 : 40;
  return {
    characterId: characterId as WorldCharacterState['characterId'],
    locationId: entryLocation(characterId, definitions),
    present,
    memoryDepth: memoryDepth(characterId),
    trustToPlayer: initialTrust,
    trustEvidence: [],
    beliefs: [],
    knowledge: [],
    intentions: intentions.map((summary, index) => ({
      intentionId: `intention.act1.${characterId}.${index + 1}`,
      summary,
      urgency: index === 0 ? ('high' as const) : ('normal' as const),
      status: 'active' as const,
      sourceEventId: null,
    })),
    commitments: [],
    unresolvedMatters: [],
    relationshipToPlayer: { attitude: 'neutral', sourceEventId: null },
    emotionalState: '按当前职责观察现场',
    memoryEventIds: [],
    nextDecisionAtMs: present ? 3_000 : 86_400_000,
  };
}

function initialFacts() {
  return {
    'fact.act1.xushu-served-liu-bei': false,
    'fact.act2.xushu-recommended-kongming': false,
    'fact.act3.player-met-kongming': false,
    'fact.act4.reader-only-longzhong-counsel': false,
    'fact.act4.liu-bei-reported-strategy-actions': false,
    'fact.act5.order-verified': false,
    'fact.act5.backup-signal-verified': false,
    'fact.act5.enemy-intelligence-confirmed': false,
    'fact.act5.route-evidence-confirmed': false,
    'fact.act5.ignition-materials-verified': false,
    'fact.act5.wind-verified': false,
    'fact.act1.held-order': false,
    'fact.act1.self-protection': false,
    'fact.act1.avoided-over-pursuit': false,
    'fact.act1.light-troops-shifted': true,
    'fact.act1.small-flags-shifted': true,
    'fact.act1.central-banner-still': true,
    'fact.act1.heavy-cart-tracks-still': true,
    'fact.act1.main-gates-still': true,
    'fact.act1.main-force-not-shifted': true,
  };
}

export function createCampaignWorldInitialState(
  contentVersion = CAMPAIGN_WORLD_CONTENT_VERSION,
): WorldState {
  const first = SIX_ACT_CAMPAIGN_DEFINITIONS[0];
  return parseWorldState({
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    contentVersion,
    chapterId: 'longzhong',
    actId: first.actId,
    sceneId: first.entrySceneId,
    revision: 0,
    simulationTimeMs: 0,
    paused: false,
    pauseReason: null,
    playerState: {
      roleId: 'role.time-displaced-household-guard',
      locationId: first.entryLocationId,
      dutyIds: [first.entryDutyId],
    },
    locations: campaignLocations(),
    characterStates: SIX_ACT_CHARACTER_PROFILES.map((profile) =>
      campaignCharacter(profile.characterId, SIX_ACT_CAMPAIGN_DEFINITIONS),
    ),
    facts: initialFacts(),
    attractors: SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === first.actId).map(
      (definition) => ({
        attractorId: definition.attractorId,
        status: 'pending',
        pressure: 0,
        satisfiedByEventId: null,
      }),
    ),
    eventLog: [],
    processedCommandIds: [],
    activeInteraction: null,
    interactionObligations: [],
    campaign: {
      metrics: { insight: 50, execution: 50, coordination: 50, integrity: 50 },
      metricEvidence: [],
      playerKnowledge: [],
      actionEvidence: [],
      actionResolutions: [],
      miniGameRuns: [],
      pendingPlayerResponse: null,
      completedOpportunityIds: [],
      actStartedAtMs: 0,
      crossActDutyIds: [],
      actSummaries: [],
      biography: { status: 'pending', text: null, citedSourceIds: [] },
      completionStatus: 'playing',
    },
  });
}
