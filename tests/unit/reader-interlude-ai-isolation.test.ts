import { describe, expect, it } from 'vitest';

import { parseWorldState, stableId, type WorldEvent } from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  buildCampaignEvidenceAssessmentRequest,
  buildCampaignWorldEvolutionRequest,
  commitCampaignEvidenceAssessment,
  createCampaignWorldInitialState,
} from '../../packages/game-domain/src/index';

function enterAct4ReaderInterlude() {
  const act4 = SIX_ACT_WORLD_ADAPTERS.get('act4.third-visit');
  let state = act4.enter(createCampaignWorldInitialState());
  const hook = act4.definition.hooks.find((item) => item.readerInterlude !== undefined)!;
  state = parseWorldState({
    ...state,
    sceneId: stableId.scene(hook.sceneId),
    playerState: { ...state.playerState, locationId: hook.locationId },
    characterStates: state.characterStates.map((character) =>
      character.present ? { ...character, locationId: hook.locationId } : character,
    ),
    campaign: {
      ...state.campaign,
      completedOpportunityIds: [hook.hookId],
    },
  });
  return act4.advanceAfterSceneAction(state);
}

function completedInteractionEvents(stateRevision: number): readonly WorldEvent[] {
  const playerId = stableId.domainEvent(`event.test.interlude-player.${stateRevision + 1}`);
  const interactionId = 'interaction.test.interlude-isolation';
  return [
    {
      eventId: playerId,
      revision: stateRevision + 1,
      occurredAtMs: 1_000,
      kind: 'player_utterance',
      visibility: 'character_experience',
      actorId: 'player',
      audienceCharacterIds: [stableId.character('zhang-fei')],
      actionTag: 'world-action.test.ask-interlude',
      beats: [{ kind: 'player_input', phase: 'current_scene', text: '方才里面谈了什么？' }],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId,
      rootEventId: playerId,
      turnRole: 'player_input',
    },
    {
      eventId: stableId.domainEvent(`event.test.interlude-reply.${stateRevision + 2}`),
      revision: stateRevision + 2,
      occurredAtMs: 2_000,
      kind: 'npc_utterance',
      visibility: 'character_experience',
      actorId: stableId.character('zhang-fei'),
      audienceCharacterIds: ['player'],
      actionTag: 'world-action.test.reply-interlude',
      beats: [
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: stableId.character('zhang-fei'),
          addressedCharacterIds: ['player'],
          text: '我也守在门外，并不知内中私谈。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId,
      rootEventId: playerId,
      turnRole: 'primary_response',
    },
  ];
}

describe('reader interlude isolation', () => {
  it('is visible to the reader but never enters player or NPC knowledge and AI context', () => {
    const state = enterAct4ReaderInterlude();
    const readerEvent = state.eventLog.find(
      (event) => event.actionTag === 'world-action.act4.reader-longzhong-counsel',
    )!;
    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.isolation.act4',
      'zhang-fei',
      '方才里面谈了什么？',
    );

    expect(readerEvent.visibility).toBe('reader_interlude');
    expect(state.campaign.playerKnowledge.map((item) => item.sourceEventId)).not.toContain(
      readerEvent.eventId,
    );
    expect(
      state.characterStates
        .flatMap((character) => character.knowledge)
        .map((item) => item.sourceEventId),
    ).not.toContain(readerEvent.eventId);
    expect(request.visibleEvents.map((event) => event.eventId)).not.toContain(readerEvent.eventId);
    expect(request.actor.relevantMemories.join(' ')).not.toContain('荆益');
  });

  it('cannot be cited as campaign action evidence', () => {
    const interludeState = enterAct4ReaderInterlude();
    const events = completedInteractionEvents(interludeState.revision);
    const state = parseWorldState({
      ...interludeState,
      revision: interludeState.revision + events.length,
      eventLog: [...interludeState.eventLog, ...events],
    });
    const request = buildCampaignEvidenceAssessmentRequest(
      state,
      'request.evidence.interlude-isolation',
      'interaction.test.interlude-isolation',
    );
    const readerEvent = interludeState.eventLog.find(
      (event) => event.actionTag === 'world-action.act4.reader-longzhong-counsel',
    )!;

    expect(request.visibleSourceEventIds).not.toContain(readerEvent.eventId);
    expect(() =>
      commitCampaignEvidenceAssessment(state, request, {
        contractVersion: request.contractVersion,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        interactionId: request.interactionId,
        claims: [
          {
            category: 'observation',
            level: 'reliable',
            dutyRelevance: 'direct',
            sourceEventIds: [events[0]!.eventId, readerEvent.eventId],
            rationale: '错误地把读者过场当成亲卫亲历。',
            remediationNeeded: false,
          },
        ],
        noClaimReason: null,
        noClaimOutcome: null,
        personalCost: null,
      }),
    ).toThrow(/non-visible source/i);
    expect(state.campaign.actionEvidence).toEqual([]);
  });
});
