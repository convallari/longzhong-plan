import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  parseWorldState,
  stableId,
  type AiWorldEvolutionRequest,
} from '../../packages/contracts/src/index';
import {
  CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  buildCampaignWorldEvolutionRequest,
  createCampaignWorldInitialState,
  nextCampaignOpenSceneActor,
  normalizeCampaignActPresence,
} from '../../packages/game-domain/src/index';

const ACT4_ENTRY_IDS = ['liu-bei', 'guan-yu', 'zhang-fei'] as const;
const ACT4_BEFORE_WAKE_ATTRACTORS = [
  'attractor.act4.dismount-half-li',
  'attractor.act4.liu-bei-waits-alone',
  'attractor.act4.guan-yu-restrains-zhang-fei',
] as const;

function enterAct4() {
  return SIX_ACT_WORLD_ADAPTERS.get('act4.third-visit').enter(createCampaignWorldInitialState());
}

function beforeKongmingWakes() {
  const entered = enterAct4();
  const presentIds = new Set<string>(ACT4_ENTRY_IDS);
  return parseWorldState({
    ...entered,
    sceneId: stableId.scene('scene.act4.kongming-wakes'),
    playerState: {
      ...entered.playerState,
      locationId: 'location.act4.cottage-outer-post',
    },
    characterStates: entered.characterStates.map((character) =>
      presentIds.has(character.characterId)
        ? {
            ...character,
            present: true,
            locationId: 'location.act4.cottage-outer-post',
          }
        : { ...character, present: false },
    ),
    attractors: entered.attractors.map((attractor) =>
      ACT4_BEFORE_WAKE_ATTRACTORS.includes(
        attractor.attractorId as (typeof ACT4_BEFORE_WAKE_ATTRACTORS)[number],
      )
        ? { ...attractor, status: 'satisfied', pressure: 100 }
        : attractor,
    ),
    campaign: {
      ...entered.campaign,
      completedOpportunityIds: [
        'opportunity.act4.prepare-third-visit',
        'opportunity.act4.zhangfei-concern',
      ],
    },
  });
}

function legacyPrematurePresence() {
  const entered = enterAct4();
  return parseWorldState({
    ...entered,
    characterStates: entered.characterStates.map((character) =>
      character.characterId === 'zhuge-liang'
        ? {
            ...character,
            present: true,
            locationId: entered.playerState.locationId,
            nextDecisionAtMs: entered.simulationTimeMs,
          }
        : character,
    ),
  });
}

function neutralSupportingUpdate(request: AiWorldEvolutionRequest, actorId: string) {
  const supporting = request.supportingActors?.find(
    (candidate) => candidate.actor.characterId === actorId,
  );
  if (supporting === undefined) throw new Error(`Missing supporting actor: ${actorId}`);
  return {
    actorId: supporting.actor.characterId,
    interactionObligationResolution: null,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: supporting.actor.emotionalState,
  };
}

function kongmingEncounterResponse(request: AiWorldEvolutionRequest) {
  return parseAiWorldEvolutionResponse({
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
    resolution: { kind: 'world_action_result', status: 'success' },
    beats: [
      {
        kind: 'stage_direction',
        phase: 'action_result',
        depictedCharacterIds: ['liu-bei', 'zhuge-liang'],
        text: '草堂门扉轻启，诸葛亮已经醒来并出现在阶前。',
      },
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: 'liu-bei',
        addressedCharacterIds: ['zhuge-liang'],
        text: '玄德久候先生。',
      },
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: 'zhuge-liang',
        addressedCharacterIds: ['liu-bei'],
        text: '有劳将军久候。',
      },
    ],
    establishedCharacterIds: ['zhuge-liang'],
    responseRequiredFromCharacterIds: [],
    playerResponseExpectation: 'none',
    interactionObligationKind: null,
    interactionObligationResolution: null,
    timeAdvanceMs: 60_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: [neutralSupportingUpdate(request, 'zhuge-liang')],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: null,
    nextDecisionInMs: 25_000,
  });
}

describe('campaign entry presence', () => {
  it('does not make a character present merely because they appear later in the act', () => {
    const state = enterAct4();
    const presentIds = state.characterStates
      .filter((character) => character.present)
      .map((character) => character.characterId);

    expect(new Set(presentIds)).toEqual(new Set(ACT4_ENTRY_IDS.map(stableId.character)));
    expect(
      state.characterStates.find((character) => character.characterId === 'zhuge-liang'),
    ).toMatchObject({ present: false });
  });
});

describe('campaign later encounters', () => {
  it('establishes a later act participant through a declared encounter before they may speak', () => {
    const state = beforeKongmingWakes();
    const actorId = nextCampaignOpenSceneActor(state);
    expect(actorId).toBe('liu-bei');
    if (actorId === null) throw new Error('Expected an act 4 scene actor');

    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.act4.kongming-wakes-encounter',
      actorId,
    );
    expect(request.presentCharacters.map((character) => character.characterId)).not.toContain(
      'zhuge-liang',
    );
    expect(request.encounterableCharacters.map((character) => character.characterId)).toContain(
      'zhuge-liang',
    );
    expect(request.requiredSceneSpeakerIds).toEqual(['liu-bei', 'zhuge-liang']);
    expect(request.allowedActions).toContainEqual(
      expect.objectContaining({
        actionTag: CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
        establishCharacterIds: ['zhuge-liang'],
      }),
    );

    const next = applyCampaignWorldProposal(state, request, kongmingEncounterResponse(request));

    expect(
      next.characterStates.find((character) => character.characterId === 'zhuge-liang'),
    ).toMatchObject({
      present: true,
      locationId: 'location.act4.cottage-outer-post',
    });
    expect(
      next.attractors.find(
        (attractor) => attractor.attractorId === 'attractor.act4.kongming-wakes-naturally',
      ),
    ).toMatchObject({ status: 'satisfied' });
  });
});

describe('legacy campaign act presence', () => {
  it('repairs an older save that only inherited premature roster presence', () => {
    const legacy = legacyPrematurePresence();
    const normalized = normalizeCampaignActPresence(legacy);

    expect(
      normalized.characterStates.find((character) => character.characterId === 'zhuge-liang'),
    ).toMatchObject({ present: false });
  });

  it('preserves an older save once the deferred character has actually appeared', () => {
    const legacy = legacyPrematurePresence();
    const appeared = parseWorldState({
      ...legacy,
      revision: legacy.revision + 1,
      eventLog: [
        ...legacy.eventLog,
        {
          eventId: stableId.domainEvent('event.test.act4.kongming-appeared'),
          revision: legacy.revision + 1,
          occurredAtMs: legacy.simulationTimeMs + 1,
          kind: 'npc_utterance',
          visibility: 'character_experience',
          actorId: stableId.character('zhuge-liang'),
          audienceCharacterIds: [stableId.character('liu-bei')],
          actionTag: 'world-action.test.act4.kongming-appeared',
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: stableId.character('zhuge-liang'),
              addressedCharacterIds: [stableId.character('liu-bei')],
              text: '有劳将军久候。',
            },
          ],
          sceneContext: {
            actId: legacy.actId,
            sceneId: legacy.sceneId,
            locationId: legacy.playerState.locationId,
          },
          destinationLocationId: null,
          establishedCharacterIds: [stableId.character('zhuge-liang')],
          interactionId: null,
          rootEventId: null,
          turnRole: 'autonomous',
        },
      ],
    });

    expect(normalizeCampaignActPresence(appeared)).toBe(appeared);
    expect(
      appeared.characterStates.find((character) => character.characterId === 'zhuge-liang'),
    ).toMatchObject({ present: true });
  });
});
