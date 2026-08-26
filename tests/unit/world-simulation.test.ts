import { describe, expect, it } from 'vitest';

import {
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  parseAiWorldEvolutionResponse,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  advanceWorldClock,
  advanceWorldToNextOpportunity,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
  nextAct3WorldOpportunity,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';

let requestSequence = 0;

function commit(
  state: WorldState,
  actorId: string,
  actionTag: string,
  text = `现场完成：${actionTag}`,
): WorldState {
  const request = buildAct3WorldEvolutionRequest(
    state,
    `request.world.sequence.${++requestSequence}`,
    actorId,
  );
  const action = request.allowedActions.find((candidate) => candidate.actionTag === actionTag);
  expect(action, `${actorId} should be allowed to perform ${actionTag}`).toBeDefined();
  const addressedCharacterIds = action?.requiredFollowupCharacterIds ?? [];
  const resolutionKind =
    action!.kind === 'speak' && action!.completion === 'open'
      ? ('scene_response' as const)
      : ('world_action_result' as const);
  const phase = resolutionKind === 'scene_response' ? 'current_scene' : 'action_result';
  return applyAct3WorldProposal(
    state,
    request,
    parseAiWorldEvolutionResponse({
      contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      actionTag,
      resolution: { kind: resolutionKind, status: 'success' },
      beats:
        action!.presentation === 'dialogue'
          ? [
              {
                kind: 'dialogue',
                phase,
                speakerId: request.actor.characterId,
                addressedCharacterIds,
                text,
              },
            ]
          : [{ kind: 'stage_direction', phase, text }],
      establishedCharacterIds: action?.establishCharacterIds ?? [],
      responseRequiredFromCharacterIds: action?.requiredFollowupCharacterIds ?? [],
      interactionObligationKind: action?.interactionObligationKind ?? null,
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
      emotionalState: '保持当前判断',
      destinationLocationId: null,
      nextDecisionInMs: 5_000,
    }),
  );
}

function prepareOpening(): WorldState {
  const due = advanceWorldToNextOpportunity(createAct3WorldInitialState());
  return commit(due, 'liu-bei', 'world-action.act3.continue-current-goal', '今日便亲往隆中。');
}

function completeThirdActHistory(): WorldState {
  let state = prepareOpening();
  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 卧龙岗下
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-longzhong-farmer');
  state = commit(state, 'longzhong-farmer', 'world-action.act3.respond-to-character');
  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 草庐
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-cottage-boy');
  state = commit(state, 'cottage-boy', 'world-action.act3.confirm-first-visit-absence');

  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 一顾归途
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-cui-zhouping');
  state = commit(state, 'cui-zhouping', 'world-action.act3.respond-to-character');
  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 回新野
  state = commit(state, 'liu-bei', 'world-action.act3.prepare-second-visit');
  state = commit(state, 'zhang-fei', 'world-action.act3.respond-to-character');

  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 风雪村舍
  state = commit(state, 'zhang-fei', 'world-action.act3.raise-snow-objection');
  state = commit(state, 'liu-bei', 'world-action.act3.respond-to-character');
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-shi-meng');
  state = commit(state, 'shi-guangyuan', 'world-action.act3.respond-to-character');
  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 二顾草庐
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-zhuge-jun');
  state = commit(state, 'zhuge-jun', 'world-action.act3.confirm-second-visit-absence');
  state = commit(state, 'liu-bei', 'world-action.act3.liu-bei-write-letter');
  state = commit(state, 'zhuge-jun', 'world-action.act3.zhuge-jun-receive-letter');

  state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION); // 二顾归途
  state = commit(state, 'liu-bei', 'world-action.act3.encounter-huang-chengyan');
  state = commit(state, 'huang-chengyan', 'world-action.act3.respond-to-character');
  return commit(state, 'liu-bei', 'world-action.act3.decide-third-visit');
}

describe('world simulation clock and player events', () => {
  it('does not let every due companion take an unsolicited autonomous turn', () => {
    let state = advanceWorldClock(createAct3WorldInitialState(), 3_000);
    state = commit(state, 'liu-bei', 'world-action.act3.observe-situation');
    state = advanceWorldClock(state, 32_000);
    expect(nextAct3WorldOpportunity(state)).toBeNull();
  });

  it('records explicit speech and action modes without guessing from the player wording', () => {
    const speech = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.player.1',
      '张将军，你为何不愿兄长再去？',
      'player_utterance',
    );
    expect(speech.eventLog.at(-1)).toMatchObject({
      actorId: 'player',
      kind: 'player_utterance',
      beats: [
        { kind: 'player_input', phase: 'current_scene', text: '张将军，你为何不愿兄长再去？' },
      ],
      turnRole: 'player_input',
    });
    expect(speech.activeInteraction?.stage).toBe('awaiting_arbitration');

    const action = recordPlayerWorldInput(
      createAct3WorldInitialState(),
      'command.world.player.2',
      '我俯身摸一摸车辙里的湿泥。',
      'player_action',
    );
    expect(action.eventLog.at(-1)).toMatchObject({
      actorId: 'player',
      kind: 'player_action',
      beats: [{ kind: 'player_input', phase: 'current_scene', text: '我俯身摸一摸车辙里的湿泥。' }],
      turnRole: 'player_input',
    });
    expect(action.activeInteraction?.stage).toBe('awaiting_arbitration');
  });
});

describe('structured scene encounters and semantic obligations', () => {
  it('keeps a nearby person unavailable until an accepted event establishes the encounter', () => {
    let state = prepareOpening();
    state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    const before = buildAct3WorldEvolutionRequest(
      state,
      'request.world.before-farmer-encounter',
      'liu-bei',
    );
    expect(before.presentCharacters.map((character) => character.characterId)).not.toContain(
      'longzhong-farmer',
    );
    expect(before.encounterableCharacters.map((character) => character.characterId)).toContain(
      'longzhong-farmer',
    );

    state = commit(state, 'liu-bei', 'world-action.act3.encounter-longzhong-farmer');
    expect(state.facts['fact.act3.encountered-longzhong-farmer']).toBe(true);
    expect(
      state.characterStates.find((character) => character.characterId === 'longzhong-farmer'),
    ).toMatchObject({ present: true, locationId: 'location.act3.longzhong-foothill' });
    expect(state.interactionObligations.at(-1)).toMatchObject({
      kind: 'answer',
      status: 'open',
      targetCharacterIds: ['longzhong-farmer'],
    });

    state = commit(state, 'longzhong-farmer', 'world-action.act3.respond-to-character');
    expect(state.interactionObligations.at(-1)).toMatchObject({
      status: 'resolved',
      resolvedTargetCharacterIds: ['longzhong-farmer'],
      resolutionKinds: ['answered'],
    });
  });
});

describe('semantic obligation resolution', () => {
  it('does not close an obligation without a declared semantic resolution', () => {
    let state = prepareOpening();
    state = commit(state, 'liu-bei', ACT3_ADVANCE_STORY_ACTION);
    state = commit(state, 'liu-bei', 'world-action.act3.encounter-longzhong-farmer');
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.missing-obligation-resolution',
      'longzhong-farmer',
    );
    const action = request.allowedActions[0]!;
    expect(() =>
      applyAct3WorldProposal(
        state,
        request,
        parseAiWorldEvolutionResponse({
          contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
          requestId: request.requestId,
          basedOnRevision: request.worldRevision,
          actionTag: action.actionTag,
          resolution: { kind: 'scene_response', status: 'success' },
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: request.actor.characterId,
              addressedCharacterIds: [],
              text: '我听见了，但此刻没有回答。',
            },
            { kind: 'stage_direction', phase: 'current_scene', text: '农人仍在田间。' },
          ],
          responseRequiredFromCharacterIds: [],
          interactionObligationKind: null,
          interactionObligationResolution: null,
          timeAdvanceMs: 1_000,
          evidence: [],
          beliefUpdates: [],
          knowledgeUpdates: [],
          intentionUpdates: [],
          commitmentUpdates: [],
          matterUpdates: [],
          relationshipAttitudeUpdate: null,
          emotionalState: '平常',
          destinationLocationId: null,
          nextDecisionInMs: 5_000,
        }),
      ),
    ).toThrow(/obligation resolution/i);
  });
});

describe('third-act original-novel scene sequence', () => {
  it('uses distinct actors for the boy, Zhang Fei, Zhuge Jun, and road encounters', () => {
    const state = completeThirdActHistory();
    expect(state.attractors.every((attractor) => attractor.status === 'satisfied')).toBe(true);
    expect(state.facts).toMatchObject({
      'fact.act3.visit-count': 2,
      'fact.act3.encountered-cottage-boy': true,
      'fact.act3.encountered-cui-zhouping': true,
      'fact.act3.snow-objection-addressed': true,
      'fact.act3.encountered-shi-meng': true,
      'fact.act3.encountered-zhuge-jun': true,
      'fact.act3.encountered-huang-chengyan': true,
      'fact.act3.player-met-kongming': false,
      'fact.act3.letter-written-by-liu-bei': true,
      'fact.act3.letter-received-by-zhuge-jun': true,
      'fact.act3.third-visit-decided': true,
    });
    expect(state.eventLog.map((event) => [event.actorId, event.actionTag])).toEqual(
      expect.arrayContaining([
        ['cottage-boy', 'world-action.act3.confirm-first-visit-absence'],
        ['zhang-fei', 'world-action.act3.raise-snow-objection'],
        ['zhuge-jun', 'world-action.act3.confirm-second-visit-absence'],
        ['huang-chengyan', 'world-action.act3.respond-to-character'],
      ]),
    );
    expect(
      state.interactionObligations.every((obligation) => obligation.status === 'resolved'),
    ).toBe(true);
    expect(state.sceneId).toBe('scene.act3.complete');
  });
});

describe('structured action authorization', () => {
  it('does not use wording blacklists and still rejects a structurally unavailable action', () => {
    const state = prepareOpening();
    const request = buildAct3WorldEvolutionRequest(
      state,
      'request.world.structural-boundary',
      'liu-bei',
    );
    expect(() =>
      applyAct3WorldProposal(
        state,
        request,
        parseAiWorldEvolutionResponse({
          contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
          requestId: request.requestId,
          basedOnRevision: request.worldRevision,
          actionTag: 'world-action.act3.confirm-second-visit-absence',
          resolution: { kind: 'world_action_result', status: 'success' },
          beats: [
            {
              kind: 'dialogue',
              phase: 'current_scene',
              speakerId: request.actor.characterId,
              addressedCharacterIds: [],
              text: '贤弟，贤弟，明日后日都可以再说。',
            },
            { kind: 'stage_direction', phase: 'current_scene', text: '刘备仍在当前现场。' },
          ],
          responseRequiredFromCharacterIds: [],
          interactionObligationKind: null,
          interactionObligationResolution: null,
          timeAdvanceMs: 1_000,
          evidence: [],
          beliefUpdates: [],
          knowledgeUpdates: [],
          intentionUpdates: [],
          commitmentUpdates: [],
          matterUpdates: [],
          relationshipAttitudeUpdate: null,
          emotionalState: '平静',
          destinationLocationId: null,
          nextDecisionInMs: 5_000,
        }),
      ),
    ).toThrow(/action is not allowed/i);

    const legal = commit(
      state,
      'liu-bei',
      ACT3_ADVANCE_STORY_ACTION,
      '贤弟，贤弟，明日后日都可以再说。',
    );
    expect(legal.revision).toBe(state.revision + 1);
  });
});
