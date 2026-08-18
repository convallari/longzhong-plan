import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  stableId,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  act3NearbyLocalCharacterIds,
  act3VisibleLocalCharacterIds,
  advanceWorldToNextOpportunity,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function commit(state: WorldState, actorId: string, actionTag: string): WorldState {
  const request = buildAct3WorldEvolutionRequest(
    state,
    `request.world.progression.${state.revision + 1}`,
    actorId,
  );
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag)!;
  const addressedCharacterIds = action.requiredFollowupCharacterIds ?? [];
  const phase = action.allowedLocationIds.length > 0 ? 'action_result' : 'current_scene';
  return applyAct3WorldProposal(
    state,
    request,
    parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag,
      beats:
        action.presentation === 'dialogue'
          ? [
              {
                kind: 'dialogue',
                phase,
                speakerId: request.actor.characterId,
                addressedCharacterIds,
                text: `形成新的现场：${actionTag}`,
              },
            ]
          : [{ kind: 'stage_direction', phase, text: `结构化行动形成新的现场：${actionTag}` }],
      establishedCharacterIds: action.establishCharacterIds ?? [],
      responseRequiredFromCharacterIds: action.requiredFollowupCharacterIds ?? [],
      interactionObligationKind: action.interactionObligationKind ?? null,
      interactionObligationResolution:
        request.interaction?.obligationId != null ? 'answered' : null,
      timeAdvanceMs: 1_000,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: '郑重',
      destinationLocationId: null,
      completedActionTag: action.completion === 'required' ? actionTag : null,
      progressionAttractorId: null,
      nextDecisionInMs: 45_000,
    }),
  );
}

function stateAfterOpening(): WorldState {
  return commit(
    advanceWorldToNextOpportunity(createAct3WorldInitialState()),
    'liu-bei',
    'world-action.act3.continue-current-goal',
  );
}

describe('third-act domain progression', () => {
  it('moves first to the original foothill encounter instead of skipping to the cottage', () => {
    const state = stateAfterOpening();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.progression.first-visit',
      'liu-bei',
    );
    expect(request.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: ACT3_ADVANCE_STORY_ACTION,
        allowedLocationIds: ['location.act3.longzhong-foothill'],
      }),
    ]);

    const foothill = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    const encounter = buildAct3WorldEvolutionRequest(
      foothill,
      'request.world.progression.farmer',
      'liu-bei',
    );
    expect(encounter.allowedActions).toEqual([
      expect.objectContaining({
        actionTag: 'world-action.act3.encounter-longzhong-farmer',
        establishCharacterIds: ['longzhong-farmer'],
        requiredFollowupCharacterIds: ['longzhong-farmer'],
      }),
    ]);
  });

  it('requires the farmer exchange before the cottage becomes the next story destination', () => {
    let state = stateAfterOpening();
    state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    expect(
      buildAct3WorldEvolutionRequest(state, 'request.world.before-farmer', 'liu-bei')
        .allowedActions,
    ).toEqual([
      expect.objectContaining({ actionTag: 'world-action.act3.encounter-longzhong-farmer' }),
    ]);

    state = commit(state, 'liu-bei', 'world-action.act3.encounter-longzhong-farmer');
    state = commit(state, 'longzhong-farmer', 'world-action.act3.respond-to-character');
    expect(
      buildAct3WorldEvolutionRequest(state, 'request.world.after-farmer', 'liu-bei').allowedActions,
    ).toEqual([
      expect.objectContaining({
        actionTag: ACT3_ADVANCE_STORY_ACTION,
        allowedLocationIds: ['location.act3.cottage-exterior'],
      }),
    ]);
  });
});

describe('third-act local presence windows', () => {
  it('distinguishes nearby from narratively established and visible', () => {
    const initial = createAct3WorldInitialState();
    const returnRoad = {
      ...initial,
      playerState: { ...initial.playerState, locationId: 'location.act3.return-road' },
      attractors: initial.attractors.map((attractor, index) =>
        index === 0 ? { ...attractor, status: 'satisfied' as const, pressure: 100 } : attractor,
      ),
    };
    expect(
      act3NearbyLocalCharacterIds(returnRoad, 'location.act3.return-road').has(
        stableId.character('cui-zhouping'),
      ),
    ).toBe(true);
    expect(
      act3VisibleLocalCharacterIds(returnRoad, 'location.act3.return-road').has(
        stableId.character('cui-zhouping'),
      ),
    ).toBe(false);
    const established = {
      ...returnRoad,
      facts: { ...returnRoad.facts, 'fact.act3.encountered-cui-zhouping': true },
    };
    expect(
      act3VisibleLocalCharacterIds(established, 'location.act3.return-road').has(
        stableId.character('cui-zhouping'),
      ),
    ).toBe(true);
  });

  it('makes Huang Chengyan nearby only after letter handoff, then visible after encounter', () => {
    const initial = createAct3WorldInitialState();
    expect(
      act3NearbyLocalCharacterIds(initial, 'location.act3.return-road').has(
        stableId.character('huang-chengyan'),
      ),
    ).toBe(false);
    const afterLetter = {
      ...initial,
      facts: { ...initial.facts, 'fact.act3.letter-received-by-zhuge-jun': true },
    };
    expect(
      act3NearbyLocalCharacterIds(afterLetter, 'location.act3.return-road').has(
        stableId.character('huang-chengyan'),
      ),
    ).toBe(true);
    expect(
      act3VisibleLocalCharacterIds(afterLetter, 'location.act3.return-road').has(
        stableId.character('huang-chengyan'),
      ),
    ).toBe(false);
  });
});

describe('third-act player-proposed travel', () => {
  it('only exposes physical movement after structured arbitration classifies an action', () => {
    const state = stateAfterOpening();
    const triggerEventId = state.eventLog.at(-1)!.eventId;
    const interaction = {
      interactionId: 'interaction.world.travel-test',
      triggerEventId,
      stage: 'awaiting_reactions' as const,
      plannedTurns: [
        {
          actorId: stableId.character('liu-bei'),
          role: 'primary' as const,
          reason: 'addressed' as const,
        },
      ],
      completedActorIds: [],
      sceneActionCommitted: false,
      playerActionRequested: false,
      speechAct: 'statement' as const,
      playerNeedsOrientation: false,
      focusEventId: triggerEventId,
      contributionPotential: true,
      responseNeed: 'optional' as const,
      sceneContinuation: 'hold' as const,
    };
    const discussion = buildAct3WorldEvolutionRequest(
      { ...state, activeInteraction: interaction },
      'request.world.discussion',
      'liu-bei',
      '我想先问清山路的情况。',
    );
    const movement = buildAct3WorldEvolutionRequest(
      { ...state, activeInteraction: { ...interaction, playerActionRequested: true } },
      'request.world.movement',
      'liu-bei',
      '采取一项仲裁器已识别的现场行动。',
    );
    expect(discussion.sceneContinuation).toBe('hold');
    expect(movement.sceneContinuation).toBe('hold');
    expect(discussion.allowedActions.map((action) => action.kind)).not.toContain('move');
    expect(movement.allowedActions.map((action) => action.kind)).toContain('move');
  });
});
