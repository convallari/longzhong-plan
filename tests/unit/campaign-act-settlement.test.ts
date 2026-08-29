import { describe, expect, it } from 'vitest';

import { SIX_ACT_HISTORY_ATTRACTORS } from '../../packages/chapter-content/src/index';
import { parseWorldState, stableId, type WorldEvent } from '../../packages/contracts/src/index';
import {
  SIX_ACT_WORLD_ADAPTERS,
  createCampaignWorldInitialState,
  normalizePendingCampaignSettlementFacts,
} from '../../packages/game-domain/src/index';
import { projectCampaignWorldView } from '../../packages/game-runtime/src/index';

function readyActEvents() {
  const initial = createCampaignWorldInitialState();
  const nodes = SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === initial.actId);
  const events: WorldEvent[] = nodes.map((node, index) => ({
    eventId: stableId.domainEvent(`event.settlement.node.${index + 1}`),
    revision: index + 1,
    occurredAtMs: (index + 1) * 1_000,
    kind: 'history_anchor',
    visibility: 'character_experience',
    actorId: node.ownerCharacterId ?? 'environment',
    audienceCharacterIds: [],
    actionTag: `world-action.settlement.node.${index + 1}`,
    beats: [{ kind: 'stage_direction', phase: 'action_result', text: node.label }],
    sceneContext: {
      actId: initial.actId,
      sceneId: initial.sceneId,
      locationId: initial.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'scene_action',
  }));
  return { initial, nodes, events };
}

function readyActWithoutParticipation() {
  const { initial, nodes, events } = readyActEvents();
  return parseWorldState({
    ...initial,
    revision: events.length,
    simulationTimeMs: events.length * 1_000,
    eventLog: events,
    attractors: initial.attractors.map((attractor) => {
      const index = nodes.findIndex((item) => item.attractorId === attractor.attractorId);
      return index < 0
        ? attractor
        : {
            ...attractor,
            status: 'satisfied' as const,
            pressure: 100,
            satisfiedByEventId: events[index]!.eventId,
          };
    }),
  });
}

function playerAttemptEvent(
  ready: ReturnType<typeof readyActWithoutParticipation>,
  interactionId: string,
): WorldEvent {
  return {
    eventId: stableId.domainEvent('event.settlement.player'),
    revision: ready.revision + 1,
    occurredAtMs: ready.simulationTimeMs + 1_000,
    kind: 'player_action',
    visibility: 'character_experience',
    actorId: 'player',
    audienceCharacterIds: [stableId.character('xu-shu')],
    actionTag: 'world-action.player.free-input',
    beats: [{ kind: 'player_input', phase: 'current_scene', text: '核验' }],
    sceneContext: {
      actId: ready.actId,
      sceneId: ready.sceneId,
      locationId: ready.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId,
    rootEventId: null,
    turnRole: 'player_input',
  };
}

function attemptResultEvent(
  ready: ReturnType<typeof readyActWithoutParticipation>,
  player: WorldEvent,
): WorldEvent {
  return {
    ...player,
    eventId: stableId.domainEvent('event.settlement.result'),
    revision: ready.revision + 2,
    occurredAtMs: ready.simulationTimeMs + 2_000,
    kind: 'npc_utterance',
    actorId: stableId.character('xu-shu'),
    audienceCharacterIds: ['player'],
    actionTag: 'world-action.act1.player-action-result',
    beats: [
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: stableId.character('xu-shu'),
        addressedCharacterIds: ['player'],
        text: '核验惊动了门前守军，却没得到足以判断阵门的新事实。',
      },
    ],
    rootEventId: player.eventId,
    turnRole: 'primary_response',
  };
}

function attemptAssessmentEvent(
  ready: ReturnType<typeof readyActWithoutParticipation>,
  player: WorldEvent,
): WorldEvent {
  return {
    ...player,
    eventId: stableId.domainEvent('event.settlement.assessment'),
    revision: ready.revision + 3,
    occurredAtMs: ready.simulationTimeMs + 2_000,
    kind: 'environment',
    actorId: 'environment',
    audienceCharacterIds: [],
    actionTag: 'world-action.campaign.evidence-result',
    beats: [
      {
        kind: 'system',
        phase: 'action_result',
        text: '亲卫尝试核验，但没有形成足以支撑职责判断的新事实。',
      },
    ],
    rootEventId: player.eventId,
    turnRole: 'autonomous',
  };
}

function readyActWithAttemptAndCost() {
  const ready = readyActWithoutParticipation();
  const interactionId = 'interaction.settlement.attempt';
  const player = playerAttemptEvent(ready, interactionId);
  const result = attemptResultEvent(ready, player);
  const assessment = attemptAssessmentEvent(ready, player);
  return parseWorldState({
    ...ready,
    revision: assessment.revision,
    simulationTimeMs: assessment.occurredAtMs,
    eventLog: [...ready.eventLog, player, result, assessment],
    campaign: {
      ...ready.campaign,
      actionResolutions: [
        {
          resolutionId: 'action-resolution.settlement.attempt',
          actId: ready.actId,
          opportunityId: 'opportunity.act1.verify-approach',
          interactionId,
          requestId: 'request.settlement.attempt',
          status: 'no_effect',
          subjectEventIds: [player.eventId, result.eventId],
          resultEventId: assessment.eventId,
          evidenceId: null,
          reason: '亲卫尝试核验，但没有形成足以支撑职责判断的新事实。',
          participationOutcome: 'attempted_no_effect',
          personalCost: {
            severity: 'meaningful',
            sourceEventIds: [player.eventId, result.eventId],
            rationale: '核验惊动了门前守军，失去了继续隐蔽观察的机会。',
          },
          resolvedAtRevision: assessment.revision,
        },
      ],
    },
  });
}

function settlementTexts(state: ReturnType<typeof readyActWithoutParticipation>) {
  const settled = SIX_ACT_WORLD_ADAPTERS.get(state.actId).complete(state);
  const recap = settled.campaign.actSummaries.find((item) => item.actId === state.actId)!;
  return {
    duty: recap.facts.find((item) => item.category === 'duty_result')?.text,
    cost: recap.facts.find((item) => item.category === 'cost')?.text,
  };
}

describe('campaign act settlement participation and cost', () => {
  it('does not accuse the player of lacking contribution when no personal action was settled', () => {
    const texts = settlementTexts(readyActWithoutParticipation());
    expect(texts.duty).toBe('本幕历史节点由在场人物推进，未产生亲卫个人职责结算。');
    expect(texts.cost).toBe('本幕没有可归于亲卫个人行动的代价记录。');
    expect(Object.values(texts).join('\n')).not.toContain('未留下可核验的个人职责贡献');
  });

  it('keeps an unsuccessful attempt and uses its explicit consequence instead of evidence score', () => {
    const texts = settlementTexts(readyActWithAttemptAndCost());
    expect(texts.duty).toContain('亲卫尝试核验');
    expect(texts.duty).toContain('由现场负责人继续处置');
    expect(texts.cost).toBe('本幕实际代价：核验惊动了门前守军，失去了继续隐蔽观察的机会。');
  });

  it('distinguishes a pure reply from an attempted duty action', () => {
    const attempted = readyActWithAttemptAndCost();
    const expressionOnly = parseWorldState({
      ...attempted,
      campaign: {
        ...attempted.campaign,
        actionResolutions: attempted.campaign.actionResolutions.map((resolution) => ({
          ...resolution,
          reason: '玩家只表示已经听见，没有作出职责处置。',
          participationOutcome: 'expression_only' as const,
          personalCost: null,
        })),
      },
    });
    const texts = settlementTexts(expressionOnly);

    expect(texts.duty).toBe('本幕记录到的玩家互动仅为回应或询问，未形成需要奖惩的个人职责处置。');
    expect(texts.cost).toBe('本幕已处理的玩家互动没有产生额外个人代价。');
  });

  it('refreshes only settlement facts in an unfinished legacy recap', () => {
    const state = readyActWithAttemptAndCost();
    const settled = SIX_ACT_WORLD_ADAPTERS.get(state.actId).complete(state);
    const legacy = parseWorldState({
      ...settled,
      campaign: {
        ...settled.campaign,
        actSummaries: settled.campaign.actSummaries.map((summary) => ({
          ...summary,
          facts: summary.facts.map((fact) =>
            fact.category === 'duty_result'
              ? { ...fact, text: '本幕职责未留下可核验的个人职责贡献。' }
              : fact.category === 'cost'
                ? { ...fact, text: '本幕个人行动没有形成额外可核验代价。' }
                : fact.category === 'public_evaluation'
                  ? { ...fact, text: '徐庶已依据本幕实际行动证据作出公开评定。' }
                  : fact,
          ),
        })),
      },
    });

    const normalized = normalizePendingCampaignSettlementFacts(legacy);
    const facts = normalized.campaign.actSummaries[0]!.facts;

    expect(facts.find((fact) => fact.category === 'duty_result')?.text).toContain('亲卫尝试核验');
    expect(facts.find((fact) => fact.category === 'cost')?.text).toContain('核验惊动了门前守军');
    expect(facts.find((fact) => fact.category === 'public_evaluation')?.text).toBe(
      '刘备已依据本幕玩家互动记录作出公开评定。',
    );
  });

  it('does not rewrite a recap after its prose has been completed', () => {
    const state = readyActWithoutParticipation();
    const settled = SIX_ACT_WORLD_ADAPTERS.get(state.actId).complete(state);
    const ready = parseWorldState({
      ...settled,
      campaign: {
        ...settled.campaign,
        actSummaries: settled.campaign.actSummaries.map((summary) => ({
          ...summary,
          status: 'ready' as const,
          text: '这是一份已经成文的幕记。',
          citedSourceIds: summary.facts
            .filter((fact) => fact.required)
            .map((fact) => fact.sourceId),
        })),
      },
    });

    expect(normalizePendingCampaignSettlementFacts(ready)).toBe(ready);
  });
});

describe('campaign player-facing participation language', () => {
  it('keeps legacy internal result terms out of feedback, event projection and settlement copy', () => {
    const attempted = readyActWithAttemptAndCost();
    const legacy = parseWorldState({
      ...attempted,
      eventLog: attempted.eventLog.map((event) =>
        event.actionTag === 'world-action.campaign.evidence-result'
          ? {
              ...event,
              beats: event.beats.map((beat) => ({ ...beat, text: 'attempted_no_effect' })),
            }
          : event,
      ),
      campaign: {
        ...attempted.campaign,
        actionResolutions: attempted.campaign.actionResolutions.map((resolution) => ({
          ...resolution,
          reason: 'attempted_no_effect',
        })),
      },
    });
    const view = projectCampaignWorldView(legacy);
    const texts = settlementTexts(legacy);

    expect(view.action.latestFeedback).toBe('你已经作出实际尝试，但这次没有形成可记入职责的结果。');
    expect(view.events.flatMap((event) => event.beats).map((beat) => beat.text)).not.toContain(
      'attempted_no_effect',
    );
    expect(texts.duty).not.toContain('attempted_no_effect');
    expect(texts.duty).toContain('你已经作出实际尝试');

    const settled = SIX_ACT_WORLD_ADAPTERS.get(legacy.actId).complete(legacy);
    const readyLegacy = parseWorldState({
      ...settled,
      campaign: {
        ...settled.campaign,
        actSummaries: settled.campaign.actSummaries.map((summary) => ({
          ...summary,
          status: 'ready' as const,
          text: '幕记成文时误写了 attempted_no_effect。',
          facts: summary.facts.map((fact) =>
            fact.category === 'duty_result' ? { ...fact, text: 'attempted_no_effect' } : fact,
          ),
          citedSourceIds: summary.facts
            .filter((fact) => fact.required)
            .map((fact) => fact.sourceId),
        })),
      },
    });
    const readyView = projectCampaignWorldView(readyLegacy);
    expect(JSON.stringify(readyView.actRecaps)).not.toContain('attempted_no_effect');
    expect(readyView.actRecaps[0]?.text).toBe('本幕亲历已经收录；职责结果与实际代价列在下方。');
  });
});
