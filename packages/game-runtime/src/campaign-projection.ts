import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_HISTORY_ATTRACTORS,
  campaignMediaFor,
  characterContinuityProfile,
} from '@longzhong/chapter-content';
import type { WorldEvent, WorldState } from '@longzhong/contracts';
import { SIX_ACT_WORLD_ADAPTERS } from '@longzhong/game-domain';

import type { CampaignWorldRuntimeView, CampaignWorldScenePresentation } from './world-types';

const METRIC_LABELS = {
  intelligence: '情报',
  coordination: '协同',
  readiness: '战备',
  standing: '声望',
} as const;

const ATTITUDE_LABELS: Readonly<Record<string, string>> = {
  neutral: '按职分相待',
  receptive: '愿意听取',
  wary: '有所保留',
  irritated: '明显不悦',
  hostile: '公开敌意',
};

const DUTY_LABELS: Readonly<Record<string, string>> = {
  'duty.act6.signal': '信号：守住约定信号与备用回路',
  'duty.act6.liaison': '联络：核实并传递敌情与路线证据',
  'duty.act6.fire-support': '点火支援：核验风向与引火条件',
  'duty.act6.local-interception': '局部阻截：守令、自保且不过度追击',
  'duty.act6.escort': '护送：保全人员与撤路的基础精锐职责',
};

function actorName(actorId: string): string {
  if (actorId === 'player') return '亲卫';
  if (actorId === 'environment') return '现场';
  return characterContinuityProfile(actorId)?.displayName ?? '在场人物';
}

function projectedBeatKind(event: WorldEvent, beat: WorldEvent['beats'][number]) {
  if (beat.kind === 'system' || event.actionTag.endsWith('.public-evaluation')) return 'system';
  return beat.kind;
}

function presentation(state: WorldState): CampaignWorldScenePresentation {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const definition = adapter.definition;
  const opportunity = adapter.currentOpportunity(state);
  const location = state.locations.find((item) => item.locationId === state.playerState.locationId);
  if (location === undefined) throw new Error('Campaign player location is missing');
  return {
    chapterLabel: `${definition.label} · ${definition.title}`,
    title: opportunity?.title ?? '本幕收束',
    progressLabel: opportunity === null ? '等待幕记' : '开放现场',
    observation: location.description,
    presentCharacterNames: state.characterStates
      .filter((character) => character.present && character.locationId === location.locationId)
      .map((character) => actorName(character.characterId)),
    objectiveLabel: opportunity?.objective ?? '阅读本幕幕记并确认下一步',
    dutyLabel: opportunity?.duty ?? '本幕职责已经结算',
    folio: { left: definition.ordinal * 2, right: definition.ordinal * 2 + 1 },
    interaction: {
      label: '直接介入',
      prompt: '直接写下想说的话或准备采取的行动。人物与后续事件会接着眼下事实回应。',
      placeholder: '说一句话、提出判断，或写下此刻准备采取的行动。',
      maxLength: 1_000,
      submitLabel: '介入现场',
      continueLabel: '继续现场',
      continueSummary: '人物与世界会接着眼下事实，推进下一件必须发生的事。',
    },
  };
}

function eventView(
  state: WorldState,
  event: WorldEvent,
  scene: CampaignWorldScenePresentation,
): CampaignWorldRuntimeView['events'][number] {
  const boundary = `${state.actId}:${state.sceneId}:${state.playerState.locationId}`;
  return {
    eventId: event.eventId,
    revision: event.revision,
    actorId: event.actorId,
    actorName: actorName(event.actorId),
    kind:
      event.actorId === 'player'
        ? 'player'
        : event.kind === 'history_anchor' || event.kind === 'history_bridge'
          ? 'history'
          : event.actorId === 'environment'
            ? 'environment'
            : 'character',
    visibility: event.visibility,
    beats: event.beats.map((beat, beatIndex) => {
      const kind = projectedBeatKind(event, beat);
      return {
        beatIndex,
        kind,
        phase: beat.phase,
        lineKind:
          kind === 'dialogue'
            ? 'dialogue'
            : kind === 'player_input'
              ? 'thought'
              : kind === 'ambient_voice'
                ? 'ambient_voice'
                : kind === 'system'
                  ? 'system'
                  : 'narration',
        speakerName:
          beat.kind === 'dialogue'
            ? actorName(beat.speakerId)
            : beat.kind === 'player_input'
              ? '亲卫'
              : beat.kind === 'ambient_voice'
                ? beat.sourceLabel
                : null,
        speakerDelivery: beat.kind === 'dialogue' ? (beat.delivery ?? null) : null,
        text: beat.text,
        sceneBoundaryKey: boundary,
        scenePresentation: scene,
      };
    }),
    sceneBoundaryKey: boundary,
    scenePresentation: scene,
    destinationSceneBoundaryKey: boundary,
    destinationScenePresentation: scene,
  };
}

function relationshipViews(state: WorldState, locationId: string) {
  return state.characterStates.map((character) => {
    const profile = characterContinuityProfile(character.characterId);
    return {
      characterId: character.characterId,
      characterName: actorName(character.characterId),
      present: character.present && character.locationId === locationId,
      publicRole: profile?.publicRole ?? '现场人物',
      baseRelationToPlayer: profile?.baseRelationToPlayer ?? '关系尚未明确。',
      attitude: ATTITUDE_LABELS[character.relationshipToPlayer.attitude] ?? '态度尚不明确',
      manifestedRecognition:
        character.trustEvidence.at(-1)?.summary ?? '目前只按公开身份和职分相待。',
      recentEvidence: character.trustEvidence.slice(-5).map((item) => ({ summary: item.summary })),
      visibleOpenMatters: character.unresolvedMatters
        .filter((matter) => matter.playerVisible && matter.status === 'open')
        .map((matter) => matter.summary),
    };
  });
}

function recapViews(state: WorldState) {
  return state.campaign.actSummaries.map((summary) => ({
    actId: summary.actId,
    status: summary.status,
    text: summary.text,
    facts: summary.facts.map((fact) => ({
      sourceId: fact.sourceId,
      category: fact.category,
      text: fact.text,
    })),
  }));
}

function historyViews(state: WorldState) {
  return state.attractors
    .filter((item) => item.status === 'satisfied')
    .map((item) => ({
      attractorId: item.attractorId,
      title:
        SIX_ACT_HISTORY_ATTRACTORS.find((definition) => definition.attractorId === item.attractorId)
          ?.label ?? '已经发生的历史事件',
    }));
}

function dutyViews(state: WorldState, duty: string | undefined) {
  const assignmentReason = state.facts['fact.act6.assignment-reason'];
  return state.playerState.dutyIds.map((dutyId) => ({
    dutyId,
    label:
      DUTY_LABELS[dutyId] ??
      (typeof assignmentReason === 'string'
        ? `${duty ?? '当前职责'}；委派依据：${assignmentReason}`
        : (duty ?? '跨幕职责')),
  }));
}

function unresolvedEvidenceInteraction(state: WorldState) {
  const resolved = new Set(state.campaign.actionResolutions.map((item) => item.interactionId));
  return (
    [...state.eventLog]
      .reverse()
      .find(
        (event) =>
          event.actorId === 'player' &&
          event.interactionId !== null &&
          !resolved.has(event.interactionId),
      )?.interactionId ?? null
  );
}

function actionView(
  state: WorldState,
  opportunity: ReturnType<ReturnType<typeof SIX_ACT_WORLD_ADAPTERS.get>['currentOpportunity']>,
) {
  const pendingEvidenceInteractionId = unresolvedEvidenceInteraction(state);
  const latest = state.campaign.actionResolutions.at(-1);
  const exit = SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition.exitAttractorId;
  const canSettle =
    state.activeInteraction === null &&
    pendingEvidenceInteractionId === null &&
    state.attractors.find((item) => item.attractorId === exit)?.status === 'satisfied';
  const recapExists = state.campaign.actSummaries.some((item) => item.actId === state.actId);
  const awaitingAi = state.activeInteraction !== null || pendingEvidenceInteractionId !== null;
  return {
    phase: recapExists
      ? ('ready_for_recap' as const)
      : awaitingAi
        ? ('awaiting_ai' as const)
        : opportunity?.isRemediation === true
          ? ('repair_available' as const)
          : canSettle
            ? ('scene_can_advance' as const)
            : ('awaiting_player' as const),
    opportunityId: opportunity?.opportunityId ?? null,
    objective: opportunity?.objective ?? '本幕现场已经收束',
    dutyBoundary: opportunity?.dutyBoundary ?? '等待幕记，不再追加行动。',
    latestFeedback: latest?.reason ?? null,
    canContinue: !state.paused && !recapExists && !awaitingAi,
    canSettle: !state.paused && !recapExists && canSettle,
    pendingEvidenceInteractionId,
  };
}

export function projectCampaignWorldView(state: WorldState): CampaignWorldRuntimeView {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const definition = adapter.definition;
  const opportunity = adapter.currentOpportunity(state);
  const scene = presentation(state);
  const location = state.locations.find(
    (item) => item.locationId === state.playerState.locationId,
  )!;
  const recap = state.campaign.actSummaries.find((item) => item.actId === state.actId);
  const sceneIndex = opportunity === null ? 0 : definition.opportunities.indexOf(opportunity);
  return {
    contentVersion: state.contentVersion,
    sceneId: state.sceneId,
    revision: state.revision,
    paused: state.paused,
    pauseReason: state.pauseReason,
    interactionStage: state.activeInteraction?.stage ?? null,
    location: {
      locationId: location.locationId,
      label: location.label,
      description: location.description,
    },
    events: state.eventLog.map((event) => eventView(state, event, scene)),
    relationships: relationshipViews(state, location.locationId),
    historyEntries: historyViews(state),
    duties: dutyViews(state, opportunity?.duty),
    scenePresentation: scene,
    act: {
      actId: definition.actId,
      label: definition.label,
      title: definition.title,
      ordinal: definition.ordinal,
      total: SIX_ACT_CAMPAIGN_DEFINITIONS.length,
      sceneIndex,
      sceneTotal: definition.opportunities.length,
    },
    media: campaignMediaFor(definition.actId, sceneIndex),
    metrics: Object.entries(state.campaign.metrics).map(([metricId, value]) => ({
      metricId: metricId as keyof typeof METRIC_LABELS,
      label: METRIC_LABELS[metricId as keyof typeof METRIC_LABELS],
      value,
    })),
    recentMetricEvidence: state.campaign.metricEvidence.slice(-8).map((evidence) => ({
      evidenceId: evidence.evidenceId,
      actId: evidence.actId,
      metricId: evidence.metricId,
      metricLabel: METRIC_LABELS[evidence.metricId],
      delta: evidence.delta,
      reason: evidence.reason,
      priorValue: evidence.resultingValue - evidence.delta,
      resultingValue: evidence.resultingValue,
    })),
    action: actionView(state, opportunity),
    recap:
      recap === undefined
        ? null
        : {
            actId: recap.actId,
            status: recap.status,
            text: recap.text,
            facts: recap.facts.map((fact) => ({
              sourceId: fact.sourceId,
              category: fact.category,
              text: fact.text,
            })),
          },
    actRecaps: recapViews(state),
    biography: state.campaign.biography,
    campaignStatus: state.campaign.completionStatus,
    completed: recap !== undefined,
  };
}
