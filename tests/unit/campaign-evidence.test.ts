import { describe, expect, it } from 'vitest';

import {
  parseWorldState,
  stableId,
  type WorldEvent,
  type WorldState,
} from '../../packages/contracts/src/index';
import {
  buildCampaignEvidenceAssessmentRequest,
  commitCampaignEvidenceAssessment,
  createCampaignWorldInitialState,
} from '../../packages/game-domain/src/index';

function event(
  revision: number,
  input: Pick<
    WorldEvent,
    'eventId' | 'kind' | 'visibility' | 'actorId' | 'beats' | 'interactionId' | 'turnRole'
  >,
): WorldEvent {
  return {
    ...input,
    revision,
    occurredAtMs: revision * 1_000,
    audienceCharacterIds:
      input.kind === 'npc_utterance'
        ? ['player']
        : input.actorId === 'player'
          ? [stableId.character('xu-shu')]
          : [],
    actionTag: `world-action.test.${revision}`,
    destinationLocationId: null,
    establishedCharacterIds: [],
    rootEventId:
      input.actorId === 'player' ? input.eventId : stableId.domainEvent('event.test.player'),
  };
}

function completedInteraction(
  state: WorldState = createCampaignWorldInitialState(),
  interactionId = 'interaction.test.one',
): WorldState {
  const suffix = interactionId === 'interaction.test.one' ? '' : '.repair';
  const offset = state.revision;
  const prior = event(offset + 1, {
    eventId: stableId.domainEvent('event.test.prior'),
    kind: 'environment',
    visibility: 'character_experience',
    actorId: 'environment',
    beats: [{ kind: 'stage_direction', phase: 'current_scene', text: '尘烟掠过阵前。' }],
    interactionId: null,
    turnRole: 'autonomous',
  });
  const player = event(offset + 2, {
    eventId: `event.test.player${suffix}` as WorldEvent['eventId'],
    kind: 'player_utterance',
    visibility: 'character_experience',
    actorId: 'player',
    beats: [{ kind: 'player_input', phase: 'current_scene', text: '我先核验旗号与退路。' }],
    interactionId,
    turnRole: 'player_input',
  });
  const reply = event(offset + 3, {
    eventId: `event.test.reply${suffix}` as WorldEvent['eventId'],
    kind: 'npc_utterance',
    visibility: 'character_experience',
    actorId: stableId.character('xu-shu'),
    beats: [
      {
        kind: 'dialogue',
        phase: 'action_result',
        speakerId: stableId.character('xu-shu'),
        addressedCharacterIds: ['player'],
        text: '先据实核验，再来回报。',
      },
    ],
    interactionId,
    turnRole: 'primary_response',
  });
  const readerOnly = event(offset + 4, {
    eventId: `event.test.reader${suffix}` as WorldEvent['eventId'],
    kind: 'history_bridge',
    visibility: 'reader_interlude',
    actorId: 'environment',
    beats: [{ kind: 'stage_direction', phase: 'current_scene', text: '读者可见的幕后调动。' }],
    interactionId,
    turnRole: 'autonomous',
  });
  return parseWorldState({
    ...state,
    revision: offset + 4,
    eventLog: [...state.eventLog, ...(offset === 0 ? [prior] : []), player, reply, readerOnly],
    activeInteraction: null,
  });
}

function completedActionInteraction(): WorldState {
  const completed = completedInteraction();
  return parseWorldState({
    ...completed,
    eventLog: completed.eventLog.map((item) =>
      item.eventId === 'event.test.player'
        ? {
            ...item,
            kind: 'player_action' as const,
            beats: [
              { kind: 'player_input' as const, phase: 'current_scene' as const, text: '核验' },
            ],
          }
        : item,
    ),
  });
}

function response(
  request: ReturnType<typeof buildCampaignEvidenceAssessmentRequest>,
  claim: Record<string, unknown> | null,
) {
  return {
    contractVersion: request.contractVersion,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    interactionId: request.interactionId,
    claims: claim === null ? [] : [claim],
    noClaimReason: claim === null ? '现场回应不足以形成可验证的职责证据。' : null,
    noClaimOutcome: claim === null ? 'expression_only' : null,
    personalCost: null,
  };
}

describe('campaign evidence request', () => {
  it('builds a canonical request only from a completed visible interaction', () => {
    const state = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      state,
      'request.evidence.one',
      'interaction.test.one',
    );

    expect(request.subjectEventIds).toEqual(['event.test.player', 'event.test.reply']);
    expect(request.playerEventId).toBe('event.test.player');
    expect(request.playerInputKind).toBe('player_utterance');
    expect(request.interactionResultEventIds).toEqual(['event.test.reply']);
    expect(request.visibleSourceEventIds).toContain('event.test.prior');
    expect(request.visibleSourceEventIds).not.toContain('event.test.reader');
    expect(request.visibleSources.map((source) => source.eventId)).toEqual(
      request.visibleSourceEventIds,
    );
    expect(request.visibleSources).toContainEqual({
      eventId: 'event.test.player',
      actorId: 'player',
      role: 'player_input',
      text: '我先核验旗号与退路。',
    });
    expect(request.visibleSources.map((source) => source.text).join('\n')).not.toContain(
      '幕后调动',
    );
    expect(request).toMatchObject({
      actId: 'act1.xinye-trial',
      sceneId: 'scene.act1.verify-formation',
      objective:
        '徐庶必须尽快判断曹仁阵势，但眼前证据只能证明轻重换位不同步，不能直接确定阵门与伏兵。',
    });

    const incomplete = parseWorldState({
      ...state,
      activeInteraction: {
        interactionId: 'interaction.test.one',
        triggerEventId: 'event.test.player',
        stage: 'awaiting_reactions',
        plannedTurns: [],
        completedActorIds: [],
        sceneActionCommitted: false,
        playerActionRequested: false,
      },
    });
    expect(() =>
      buildCampaignEvidenceAssessmentRequest(
        incomplete,
        'request.evidence.incomplete',
        'interaction.test.one',
      ),
    ).toThrow(/complete|active/i);
  });
});

describe('campaign evidence commit', () => {
  it('records no-effect once without creating metric or action evidence', () => {
    const initial = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.none',
      'interaction.test.one',
    );
    const payload = response(request, null);
    const committed = commitCampaignEvidenceAssessment(initial, request, payload);
    const replayed = commitCampaignEvidenceAssessment(committed, request, payload);

    expect(committed.campaign.actionResolutions).toHaveLength(1);
    expect(committed.campaign.actionResolutions[0]).toMatchObject({
      interactionId: 'interaction.test.one',
      status: 'no_effect',
      evidenceId: null,
      participationOutcome: 'expression_only',
      personalCost: null,
    });
    expect(committed.campaign.actionEvidence).toEqual([]);
    expect(committed.campaign.metricEvidence).toEqual([]);
    expect(committed.campaign.completedOpportunityIds).not.toContain(
      'opportunity.act1.verify-approach',
    );
    expect(replayed).toEqual(committed);
  });
});

describe('campaign explicit action participation', () => {
  it('keeps a short explicit action and its actual personal cost even when it earns no evidence', () => {
    const initial = completedActionInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.action-no-effect',
      'interaction.test.one',
    );
    expect(request.playerInputKind).toBe('player_action');
    expect(
      request.visibleSources.find((item) => item.eventId === request.playerEventId)?.role,
    ).toBe('player_input');
    expect(request.interactionResultEventIds).toEqual(['event.test.reply']);

    const committed = commitCampaignEvidenceAssessment(initial, request, {
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [],
      noClaimReason: '亲卫开始核验，但现场结果没有形成足以支撑职责判断的新事实。',
      noClaimOutcome: 'attempted_no_effect',
      personalCost: {
        severity: 'minor',
        sourceEventIds: ['event.test.player', 'event.test.reply'],
        rationale: '这次核验耗费了时间，但没有造成进一步损失。',
      },
    });

    expect(committed.campaign.actionEvidence).toEqual([]);
    expect(committed.campaign.metricEvidence).toEqual([]);
    expect(committed.campaign.actionResolutions[0]).toMatchObject({
      participationOutcome: 'attempted_no_effect',
      personalCost: {
        severity: 'minor',
        rationale: '这次核验耗费了时间，但没有造成进一步损失。',
      },
    });
  });

  it('replaces internal assessment terms before they enter player-facing world text', () => {
    const initial = completedActionInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.internal-term',
      'interaction.test.one',
    );
    const committed = commitCampaignEvidenceAssessment(initial, request, {
      contractVersion: request.contractVersion,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      interactionId: request.interactionId,
      claims: [],
      noClaimReason: '判定结果：attempted_no_effect',
      noClaimOutcome: 'attempted_no_effect',
      personalCost: null,
    });
    const resolution = committed.campaign.actionResolutions.at(-1)!;
    const assessmentEvent = committed.eventLog.find(
      (event) => event.eventId === resolution.resultEventId,
    )!;

    expect(resolution.reason).toBe('你已经作出实际尝试，但这次没有形成可记入职责的结果。');
    expect(assessmentEvent.beats[0]?.text).toBe(resolution.reason);
    expect(resolution.reason).not.toContain('attempted_no_effect');
  });
});

describe('campaign accepted evidence commit', () => {
  it('maps accepted qualitative evidence without inventing authored content facts', () => {
    const initial = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.observation',
      'interaction.test.one',
    );
    const payload = response(request, {
      category: 'observation',
      level: 'reliable',
      dutyRelevance: 'direct',
      sourceEventIds: ['event.test.player', 'event.test.reply'],
      rationale: '评定结果：evidence_accepted，等级 reliable。',
      remediationNeeded: false,
    });
    const committed = commitCampaignEvidenceAssessment(initial, request, payload);
    const replayed = commitCampaignEvidenceAssessment(committed, request, payload);

    expect(committed.campaign.metrics.insight).toBe(55);
    expect(committed.campaign.metricEvidence[0]).toMatchObject({
      metricId: 'insight',
      delta: 5,
    });
    expect(committed.campaign.actionEvidence[0]).toMatchObject({
      category: 'observation',
      level: 'reliable',
      opportunityId: 'opportunity.act1.verify-approach',
    });
    expect(committed.campaign.actionResolutions[0]?.status).toBe('accepted');
    expect(committed.campaign.actionResolutions[0]?.reason).toBe('这次行动已经记入本幕职责。');
    expect(committed.campaign.actionEvidence[0]?.rationale).toBe('这次行动已经记入本幕职责。');
    expect(committed.campaign.metricEvidence[0]?.reason).toBe('这次行动已经记入本幕职责。');
    expect(replayed).toEqual(committed);
    expect(committed.campaign.completedOpportunityIds).toContain(
      'opportunity.act1.verify-approach',
    );
    expect(committed.facts).toEqual(initial.facts);
  });
});

describe('campaign player-owned opportunity resolution', () => {
  it('records a supporting contribution without consuming the player-owned opportunity', () => {
    const initial = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.supporting',
      'interaction.test.one',
    );
    const committed = commitCampaignEvidenceAssessment(
      initial,
      request,
      response(request, {
        category: 'observation',
        level: 'limited_effective',
        dutyRelevance: 'supporting',
        sourceEventIds: ['event.test.player'],
        rationale: '玩家指出一处可复查现象，但尚未回应当前职责的关键判断。',
        remediationNeeded: false,
      }),
    );

    expect(committed.campaign.actionEvidence[0]?.dutyRelevance).toBe('supporting');
    expect(committed.campaign.completedOpportunityIds).not.toContain(
      'opportunity.act1.verify-approach',
    );
  });
});

describe('campaign evidence scene attribution', () => {
  it('attributes a completed interaction to its recorded scene after the world has moved', () => {
    const completed = completedInteraction();
    const moved = parseWorldState({
      ...completed,
      sceneId: 'scene.act1.report-priority',
      eventLog: completed.eventLog.map((item) =>
        item.interactionId === 'interaction.test.one'
          ? {
              ...item,
              sceneContext: {
                actId: completed.actId,
                sceneId: 'scene.act1.verify-formation',
                locationId: completed.playerState.locationId,
              },
            }
          : item,
      ),
    });
    const request = buildCampaignEvidenceAssessmentRequest(
      moved,
      'request.evidence.recorded-scene',
      'interaction.test.one',
    );
    const committed = commitCampaignEvidenceAssessment(
      moved,
      request,
      response(request, {
        category: 'observation',
        level: 'reliable',
        dutyRelevance: 'direct',
        sourceEventIds: ['event.test.player'],
        rationale: '玩家在原现场完成了直接核验，结论应归入原现场机会。',
        remediationNeeded: false,
      }),
    );

    expect(request.sceneId).toBe('scene.act1.verify-formation');
    expect(committed.campaign.actionEvidence.at(-1)?.opportunityId).toBe(
      'opportunity.act1.verify-approach',
    );
  });
});

describe('campaign evidence remediation and rejection', () => {
  it('keeps failure evidence when a later remediation restores part of the same metric', () => {
    const initial = completedInteraction();
    const failedRequest = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.failure',
      'interaction.test.one',
    );
    const failed = commitCampaignEvidenceAssessment(
      initial,
      failedRequest,
      response(failedRequest, {
        category: 'communication',
        level: 'clear_failure',
        dutyRelevance: 'overreach',
        sourceEventIds: ['event.test.player'],
        rationale: '回报把尚未核实的判断说成定论，越过了当前职责边界。',
        remediationNeeded: true,
      }),
    );
    const repairedInteraction = completedInteraction(failed, 'interaction.test.repair');
    const repairRequest = buildCampaignEvidenceAssessmentRequest(
      repairedInteraction,
      'request.evidence.repair',
      'interaction.test.repair',
      failedRequest.requestId,
    );
    const repaired = commitCampaignEvidenceAssessment(
      repairedInteraction,
      repairRequest,
      response(repairRequest, {
        category: 'remediation',
        level: 'limited_effective',
        dutyRelevance: 'direct',
        sourceEventIds: ['event.test.player.repair', 'event.test.reply.repair'],
        rationale: '玩家重新说明证据边界，补正了此前失实回报。',
        remediationNeeded: false,
      }),
    );

    expect(repaired.campaign.metrics.coordination).toBe(48);
    expect(repaired.campaign.actionEvidence.map((item) => item.level)).toEqual([
      'clear_failure',
      'limited_effective',
    ]);
    expect(repaired.campaign.metricEvidence.map((item) => item.delta)).toEqual([-5, 3]);
  });
});

describe('campaign evidence rejection', () => {
  it('rejects stale requests and reader-only sources without mutating state', () => {
    const initial = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.stale',
      'interaction.test.one',
    );
    const changed = parseWorldState({ ...initial, revision: initial.revision + 1 });
    expect(() =>
      commitCampaignEvidenceAssessment(
        changed,
        request,
        response(request, {
          category: 'observation',
          level: 'reliable',
          dutyRelevance: 'direct',
          sourceEventIds: ['event.test.player', 'event.test.reader'],
          rationale: '引用了角色不可知的读者过场。',
          remediationNeeded: false,
        }),
      ),
    ).toThrow(/revision|canonical|visible/i);
    expect(changed.campaign.metricEvidence).toEqual([]);
  });

  it('rejects visible event text that no longer matches the canonical world event', () => {
    const initial = completedInteraction();
    const request = buildCampaignEvidenceAssessmentRequest(
      initial,
      'request.evidence.forged-text',
      'interaction.test.one',
    );
    const forged = {
      ...request,
      visibleSources: request.visibleSources.map((source) =>
        source.eventId === 'event.test.player'
          ? { ...source, text: '我已经完成全部核验并取得主功。' }
          : source,
      ),
    };
    expect(() => commitCampaignEvidenceAssessment(initial, forged, response(forged, null))).toThrow(
      /canonical/i,
    );
    expect(initial.campaign.metricEvidence).toEqual([]);
  });
});
