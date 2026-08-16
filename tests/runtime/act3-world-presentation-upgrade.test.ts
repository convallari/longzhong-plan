import { describe, expect, it } from 'vitest';

import { migrateWorldStateV5, parseWorldState } from '../../packages/contracts/src/index';
import {
  ACT3_ADVANCE_STORY_ACTION,
  createAct3WorldInitialState,
  upgradeAct3WorldContent,
} from '../../packages/game-domain/src/index';
import { projectAct3WorldView } from '../../packages/game-runtime/src/index';

function multiDialogueProjectionState() {
  const baseline = createAct3WorldInitialState();
  return parseWorldState({
    ...baseline,
    revision: 1,
    eventLog: [
      {
        eventId: 'event.world.multi-dialogue-projection',
        revision: 1,
        occurredAtMs: 1_000,
        kind: 'npc_utterance',
        visibility: 'character_experience',
        actorId: 'liu-bei',
        audienceCharacterIds: ['player'],
        actionTag: 'world-action.act3.respond-to-player',
        beats: [
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: 'liu-bei',
            addressedCharacterIds: ['player'],
            text: '先说你亲眼所见。',
          },
          { kind: 'stage_direction', phase: 'current_scene', text: '刘备稍作思量。' },
          {
            kind: 'dialogue',
            phase: 'current_scene',
            speakerId: 'liu-bei',
            addressedCharacterIds: ['player'],
            delivery: '沉声',
            text: '未证实之处，不可当作定论。',
          },
        ],
        destinationLocationId: null,
        establishedCharacterIds: [],
        interactionId: null,
        rootEventId: null,
        turnRole: 'primary_response',
      },
    ],
  });
}

describe('Act3 world legacy presentation upgrade', () => {
  it('upgrades legacy story-advance utterances to uncredited narration without rewriting text', () => {
    const baseline = createAct3WorldInitialState('world-live-ai-004');
    const publicText = '次日清晨，刘备带着关羽、张飞出发。刘备勒住马道：“前面便是卧龙岗了。”';
    const legacyBaseline = structuredClone(baseline) as unknown as Record<string, unknown>;
    delete legacyBaseline.campaign;
    const legacy = migrateWorldStateV5({
      ...legacyBaseline,
      schemaVersion: 5,
      revision: 1,
      contentVersion: 'world-live-ai-004',
      eventLog: [
        {
          eventId: 'event.world.1',
          revision: 1,
          occurredAtMs: 1_000,
          kind: 'npc_utterance',
          actorId: 'liu-bei',
          audienceCharacterIds: ['guan-yu', 'zhang-fei'],
          actionTag: ACT3_ADVANCE_STORY_ACTION,
          segments: [
            { kind: 'actor_utterance', text: publicText },
            { kind: 'observable_action', text: '一行人抵达卧龙岗下。' },
          ],
          destinationLocationId: 'location.act3.longzhong-foothill',
          establishedCharacterIds: [],
          interactionId: null,
          rootEventId: null,
          turnRole: 'scene_action',
        },
      ],
    });

    const upgraded = upgradeAct3WorldContent(legacy);

    expect(upgraded.eventLog[0]).toMatchObject({
      kind: 'npc_action',
      actorId: 'liu-bei',
      beats: [
        { kind: 'stage_direction', phase: 'current_scene', text: publicText },
        { kind: 'stage_direction', phase: 'action_result', text: '一行人抵达卧龙岗下。' },
      ],
    });
    expect(projectAct3WorldView(upgraded).events[0]).toMatchObject({
      beats: expect.arrayContaining([
        expect.objectContaining({ lineKind: 'narration', speakerName: null, text: publicText }),
      ]),
    });
  });

  it('projects repeated speeches by one actor in their original screenplay order', () => {
    expect(projectAct3WorldView(multiDialogueProjectionState()).events[0]?.beats).toMatchObject([
      { lineKind: 'dialogue', speakerName: '刘备', text: '先说你亲眼所见。' },
      { lineKind: 'narration', speakerName: null, text: '刘备稍作思量。' },
      {
        lineKind: 'dialogue',
        speakerName: '刘备',
        speakerDelivery: '沉声',
        text: '未证实之处，不可当作定论。',
      },
    ]);
  });
});
