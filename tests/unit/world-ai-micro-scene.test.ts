import { describe, expect, it } from 'vitest';

import { AI_SCENE_ARBITRATION_CONTRACT_VERSION } from '../../packages/contracts/src/index';
import {
  applyAct3WorldProposal,
  buildAct3SceneArbitrationRequest,
  buildAct3WorldEvolutionRequest,
  commitAct3SceneArbitration,
  createAct3WorldInitialState,
  recordPlayerWorldInput,
} from '../../packages/game-domain/src/index';
import { continuityResponse } from './support/world-continuity-response';

function responderScene() {
  const recorded = recordPlayerWorldInput(
    createAct3WorldInitialState(),
    'command.world.interjection.context',
    '刘备不过如此。',
  );
  const arbitration = buildAct3SceneArbitrationRequest(
    recorded,
    'request.world.interjection.context.arbitration',
  );
  const planned = commitAct3SceneArbitration(recorded, arbitration, {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: arbitration.requestId,
    basedOnRevision: arbitration.worldRevision,
    speechAct: 'statement',
    playerNeedsOrientation: false,
    contributionPotential: true,
    responseNeed: 'optional',
    sceneContinuation: 'may',
    continuationEventId: null,
    silenceReason: null,
    turns: [
      { actorId: 'zhang-fei', role: 'interjector', reason: 'protective_reaction' },
      { actorId: 'liu-bei', role: 'primary', reason: 'addressed' },
    ],
  });
  const request = buildAct3WorldEvolutionRequest(
    planned,
    'request.world.interjection.context.liu-bei',
    'liu-bei',
    '刘备不过如此。',
  );
  const supporting = request.supportingActors?.find(
    (item) => item.actor.characterId === 'zhang-fei',
  );
  if (supporting === undefined) throw new Error('Expected Zhang Fei as the interjector');
  return { planned, request, supporting };
}

describe('world scene responder context', () => {
  it('lets selected responders share one ordered micro-scene without a second request', () => {
    const { planned, request, supporting } = responderScene();
    const result = applyAct3WorldProposal(
      planned,
      request,
      continuityResponse(request, {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: supporting.actor.characterId,
            addressedCharacterIds: [],
            text: '休得对我兄长无礼。',
          },
          { kind: 'stage_direction', phase: 'current_scene', text: '张飞横身上前。' },
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: ['player'],
            text: '亲卫若有异议，可当面说清依据。',
          },
        ],
        supportingActorUpdates: [
          {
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
          },
        ],
      }),
    );

    expect(request.requiredSceneSpeakerIds).toEqual(['liu-bei']);
    expect(result.activeInteraction).toBeNull();
    expect(
      result.eventLog
        .at(-1)
        ?.beats.flatMap((beat) => (beat.kind === 'dialogue' ? [beat.speakerId] : [])),
    ).toEqual(['zhang-fei', 'liu-bei']);
  });

  it('finishes the interaction when an optional interjector stays silent', () => {
    const { planned, request } = responderScene();
    const result = applyAct3WorldProposal(
      planned,
      request,
      continuityResponse(request, {
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: request.actor.characterId,
            addressedCharacterIds: ['player'],
            text: '亲卫若有异议，可当面说清依据。',
          },
        ],
      }),
    );

    expect(result.activeInteraction).toBeNull();
    expect(
      result.eventLog
        .at(-1)
        ?.beats.flatMap((beat) => (beat.kind === 'dialogue' ? [beat.speakerId] : [])),
    ).toEqual(['liu-bei']);
  });
});
