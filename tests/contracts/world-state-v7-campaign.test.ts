import { describe, expect, it } from 'vitest';

import {
  WORLD_SAVE_CONTRACT_VERSION,
  parseOrMigrateWorldSaveEnvelope,
  parseWorldState,
} from '../../packages/contracts/src/index';
import { createAct3WorldInitialState } from '../../packages/game-domain/src/index';

// This contract suite holds the complete v8 save and reader-visibility invariant together.
// eslint-disable-next-line max-lines-per-function
describe('WorldState v8 campaign continuity', () => {
  it('round-trips exact public metrics, player knowledge, summaries and biography state', () => {
    const state = createAct3WorldInitialState('campaign-six-act-001');

    const parsed = parseWorldState(JSON.parse(JSON.stringify(state)));

    expect(parsed.campaign.metrics).toEqual({
      insight: 50,
      execution: 50,
      coordination: 50,
      integrity: 50,
    });
    expect(parsed.campaign.metricEvidence).toEqual([]);
    expect(parsed.campaign.playerKnowledge).toEqual([]);
    expect(parsed.campaign.pendingPlayerResponse).toBeNull();
    expect(parsed.campaign.completedOpportunityIds).toEqual([]);
    expect(parsed.campaign.actSummaries).toEqual([]);
    expect(parsed.campaign.biography).toEqual({
      status: 'pending',
      text: null,
      citedSourceIds: [],
    });
  });

  it('rejects removed wall-clock silence fields in strict v8 state', () => {
    const state = createAct3WorldInitialState('campaign-six-act-001');
    expect(() =>
      parseWorldState({
        ...state,
        campaign: { ...state.campaign, playerSilenceCount: 1 },
      }),
    ).toThrow(/unknown fields/i);
  });

  it('round-trips an optional short delivery note without changing save v8', () => {
    const state = createAct3WorldInitialState('campaign-six-act-001');
    const event = {
      eventId: 'event.dialogue.with-delivery',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_utterance' as const,
      visibility: 'character_experience' as const,
      actorId: 'liu-bei',
      audienceCharacterIds: [],
      actionTag: 'world-action.dialogue.with-delivery',
      beats: [
        {
          kind: 'dialogue' as const,
          phase: 'current_scene' as const,
          speakerId: 'liu-bei',
          addressedCharacterIds: [],
          delivery: '沉声',
          text: '此事还需从长计议。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'autonomous' as const,
    };

    const parsed = parseWorldState({ ...state, revision: 1, eventLog: [event] });

    expect(parsed.schemaVersion).toBe(8);
    expect(parsed.eventLog[0]?.beats[0]).toMatchObject({
      kind: 'dialogue',
      delivery: '沉声',
      text: '此事还需从长计议。',
    });
  });

  it('persists stable depicted-character IDs on accepted stage directions', () => {
    const state = createAct3WorldInitialState('campaign-six-act-001');
    const event = {
      eventId: 'event.stage.with-depicted-characters',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'npc_action' as const,
      visibility: 'character_experience' as const,
      actorId: 'liu-bei',
      audienceCharacterIds: [],
      actionTag: 'world-action.stage.with-depicted-characters',
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          depictedCharacterIds: ['liu-bei', 'guan-yu'],
          text: '刘备与关羽一同查看眼前行装。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'autonomous' as const,
    };

    const parsed = parseWorldState({ ...state, revision: 1, eventLog: [event] });

    expect(parsed.eventLog[0]?.beats[0]).toMatchObject({
      kind: 'stage_direction',
      depictedCharacterIds: ['liu-bei', 'guan-yu'],
    });
  });

  it('rejects character knowledge sourced only from a reader interlude', () => {
    const state = createAct3WorldInitialState();
    const event = {
      eventId: 'event.reader.longzhong-dialogue',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'environment' as const,
      visibility: 'reader_interlude' as const,
      actorId: 'environment' as const,
      audienceCharacterIds: [],
      actionTag: 'world-action.act4.reader-longzhong-dialogue',
      beats: [
        { kind: 'stage_direction' as const, phase: 'current_scene' as const, text: '隆中对。' },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'autonomous' as const,
    };

    expect(() =>
      parseWorldState({
        ...state,
        revision: 1,
        eventLog: [event],
        facts: { ...state.facts, 'fact.act4.reader-only-strategy': true },
        campaign: {
          ...state.campaign,
          playerKnowledge: [
            {
              knowledgeId: 'knowledge.player.reader-only-strategy',
              factId: 'fact.act4.reader-only-strategy',
              sourceKind: 'observed',
              sourceEventId: event.eventId,
            },
          ],
        },
      }),
    ).toThrow(/reader interlude/i);
  });

  it('rejects NPC knowledge sourced from a reader-only interlude', () => {
    const state = createAct3WorldInitialState();
    const event = {
      eventId: 'event.reader.strategy-npc',
      revision: 1,
      occurredAtMs: 1_000,
      kind: 'environment' as const,
      visibility: 'reader_interlude' as const,
      actorId: 'environment' as const,
      audienceCharacterIds: [],
      actionTag: 'world-action.act4.reader-strategy-npc',
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'current_scene' as const,
          text: '读者得见密谈。',
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'autonomous' as const,
    };
    const first = state.characterStates[0]!;
    expect(() =>
      parseWorldState({
        ...state,
        revision: 1,
        eventLog: [event],
        facts: { ...state.facts, 'fact.reader.strategy-npc': true },
        characterStates: [
          {
            ...first,
            knowledge: [
              {
                knowledgeId: 'knowledge.reader.strategy-npc',
                factId: 'fact.reader.strategy-npc',
                sourceKind: 'observed',
                sourceEventId: event.eventId,
              },
            ],
          },
          ...state.characterStates.slice(1),
        ],
      }),
    ).toThrow(/reader interlude/i);
  });

  it('does not auto-migrate old playtest envelopes into the six-act namespace', () => {
    const state = createAct3WorldInitialState();
    const legacyEnvelope = {
      contractVersion: 6,
      slotId: 'slot.world.act3',
      contentVersion: state.contentVersion,
      createdAtMs: 10,
      updatedAtMs: 10,
      state: { ...state, schemaVersion: 6 },
    };

    expect(WORLD_SAVE_CONTRACT_VERSION).toBe(8);
    expect(() => parseOrMigrateWorldSaveEnvelope(legacyEnvelope)).toThrow(/unsupported/i);
  });
});
