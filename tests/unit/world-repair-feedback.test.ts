import { describe, expect, it } from 'vitest';

import { worldRepairFeedback } from '../../apps/game-web/src/controller';
import {
  buildAct3WorldEvolutionRequest,
  buildCampaignWorldEvolutionRequest,
  createCampaignWorldInitialState,
  createAct3WorldInitialState,
  nextCampaignOpenSceneActor,
} from '../../packages/game-domain/src/index';

describe('world repair feedback', () => {
  it('repairs a required action from its structured description instead of text keywords', () => {
    const request = {
      ...buildAct3WorldEvolutionRequest(
        createAct3WorldInitialState(),
        'request.world-session.destination-feedback',
        'liu-bei',
      ),
      allowedActions: [
        {
          actionTag: 'world-action.act3.advance-story',
          kind: 'act' as const,
          presentation: 'stage_direction' as const,
          completion: 'required' as const,
          description: '第二次拜访必须已经抵达草庐外。',
          allowedLocationIds: ['location.act3.cottage-exterior'],
        },
      ],
    };

    const feedback = worldRepairFeedback(
      request,
      new TypeError('AI world required action must resolve as one successful world action result'),
    );
    expect(feedback).toContain('第二次拜访必须已经抵达草庐外');
    expect(feedback).toContain('完整、可见');
  });

  it('repairs generic reply obligations and reserved continuity IDs without naming a scene', () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.world-session.generic-feedback',
      'liu-bei',
    );

    expect(
      worldRepairFeedback(
        request,
        new TypeError('AI world response leaves an addressed question without a followup'),
      ),
    ).toContain('responseRequiredFromCharacterIds');
    expect(
      worldRepairFeedback(
        request,
        new TypeError('AI world response did not use the reserved intention creation ID'),
      ),
    ).toContain('continuityCreationIds');
  });

  it('names every approved speaker when a screenplay used an unapproved actor', () => {
    const state = createCampaignWorldInitialState();
    const request = buildCampaignWorldEvolutionRequest(
      state,
      'request.world-session.speaker-feedback',
      nextCampaignOpenSceneActor(state)!,
    );
    const feedback = worldRepairFeedback(
      request,
      new TypeError(
        'ProviderWorldScreenplay[3].characterDialogue.speakerId is not an approved scene actor',
      ),
    );

    for (const speakerId of [
      request.actor.characterId,
      ...(request.supportingActors ?? []).map((item) => item.actor.characterId),
    ]) {
      expect(feedback).toContain(speakerId);
    }
  });
});
