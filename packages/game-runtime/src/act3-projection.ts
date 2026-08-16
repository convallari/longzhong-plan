import { SIX_ACT_CAMPAIGN_DEFINITIONS, campaignMediaForAct } from '@longzhong/chapter-content';
import type { WorldEvent, WorldState } from '@longzhong/contracts';
import {
  CAMPAIGN_AUTONOMOUS_DELAY_MS,
  CAMPAIGN_PLAYER_RESPONSE_DELAY_MS,
  createAct3WorldInitialState,
  replayAct3PresentationTimeline,
} from '@longzhong/game-domain';

import { dutyLabel, objectiveLabel } from './act3-scene-objectives';
import {
  projectAct3Metrics,
  projectAct3Relationships as projectRelationships,
} from './act3-projection-support';
import type {
  Act3WorldRuntimeView,
  Act3WorldScenePresentation,
  CampaignWorldMediaView,
} from './world-types';

const CHARACTER_NAMES: Readonly<Record<string, string>> = {
  'liu-bei': '刘备',
  'guan-yu': '关羽',
  'zhang-fei': '张飞',
  'zhuge-jun': '诸葛均',
  'cui-zhouping': '崔州平',
  'shi-guangyuan': '石广元',
  'meng-gongwei': '孟公威',
  'huang-chengyan': '黄承彦',
  'longzhong-farmer': '隆中农人',
  'cottage-boy': '草庐童子',
};

function legacyActVisual(actId: string): CampaignWorldMediaView {
  const media = campaignMediaForAct(actId).find((item) => item.role === 'act_intro');
  if (media === undefined) throw new Error('World campaign act intro is missing');
  if (media.kind === 'image') {
    if (media.layout === 'strategy-map') throw new Error('Campaign image layout is invalid');
    return {
      mediaId: media.mediaId,
      kind: media.kind,
      layout: media.layout,
      src: media.src,
      alt: media.alt,
      caption: media.caption,
      narrative: media.narrative,
      objectPosition: media.objectPosition,
    };
  }
  if (media.kind === 'placeholder') {
    if (media.layout === 'strategy-map') throw new Error('Campaign placeholder layout is invalid');
    return {
      mediaId: media.mediaId,
      kind: media.kind,
      layout: media.layout,
      alt: media.alt,
      caption: media.caption,
      narrative: media.narrative,
      brief: media.brief,
    };
  }
  if (media.layout !== 'strategy-map') throw new Error('Campaign strategy map layout is invalid');
  return {
    mediaId: media.mediaId,
    kind: media.kind,
    layout: media.layout,
    alt: media.alt,
    caption: media.caption,
    narrative: media.narrative,
  };
}

const DUTY_NAMES: Readonly<Record<string, string>> = {
  'duty.act3.retinue-preparation': '随行准备与亲卫照应',
};

const ATTRACTOR_TITLES: Readonly<Record<string, string>> = {
  'attractor.act3.first-visit-absence': '一顾不遇',
  'attractor.act3.second-visit-absence': '二顾不遇',
  'attractor.act3.liu-bei-letter': '刘备亲笔留书，由诸葛均接收',
  'attractor.act3.decide-third-visit': '刘备决定择日第三顾',
};

function actorName(actorId: string): string {
  if (actorId === 'player') return '我';
  if (actorId === 'environment') return '现场';
  return CHARACTER_NAMES[actorId] ?? '在场人物';
}

function beatPresentation(actorId: string, kind: WorldEvent['beats'][number]['kind']) {
  if (kind === 'player_input') return { lineKind: 'thought' as const, speakerName: '我' };
  if (kind === 'dialogue')
    return { lineKind: 'dialogue' as const, speakerName: actorName(actorId) };
  if (kind === 'ambient_voice') return { lineKind: 'ambient_voice' as const, speakerName: null };
  if (kind === 'system') return { lineKind: 'system' as const, speakerName: null };
  return { lineKind: 'narration' as const, speakerName: null };
}

function progressLabel(state: WorldState): string {
  const firstComplete = state.attractors[0]?.status === 'satisfied';
  const secondComplete = state.attractors[1]?.status === 'satisfied';
  if (secondComplete) return '二顾 · 归途';
  if (firstComplete) {
    if (state.facts['fact.act3.second-visit-arrived'] === true) return '二顾 · 隆中';
    if (state.facts['fact.act3.returned-after-first-visit'] === true) return '两顾之间 · 归途';
    return '一顾 · 未遇';
  }
  return state.playerState.locationId === 'location.act3.xinye-residence'
    ? '一顾 · 准备'
    : '一顾 · 隆中';
}

function scenePresentation(
  state: WorldState,
  location: WorldState['locations'][number],
): Act3WorldScenePresentation {
  const presentCharacterNames = state.characterStates
    .filter((character) => character.present && character.locationId === location.locationId)
    .map((character) => actorName(character.characterId));
  const dutyId = state.playerState.dutyIds[0];
  return {
    actId: 'act3.two-visits',
    actOrdinal: 3,
    sceneId: state.sceneId,
    chapterLabel: '第三幕 · 两顾空山',
    title: location.label,
    progressLabel: progressLabel(state),
    observation: location.description,
    presentCharacterNames,
    objectiveLabel: objectiveLabel(state),
    dutyLabel: dutyId === undefined ? null : dutyLabel(state),
    folio: { left: 2, right: 3 },
    interaction: {
      label: '直接介入',
      prompt: '直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。',
      placeholder: '直接说一句话、问一个问题，或写下此刻准备采取的行动。',
      maxLength: 1_000,
      submitLabel: '介入现场',
    },
  };
}

function eventKind(event: WorldEvent): Act3WorldRuntimeView['events'][number]['kind'] {
  if (event.actorId === 'player') return 'player';
  if (event.kind === 'environment') return 'environment';
  if (event.kind === 'history_anchor' || event.kind === 'history_bridge') return 'history';
  return 'character';
}

function projectWorldEvents(
  state: WorldState,
  timeline: readonly WorldState[],
): Act3WorldRuntimeView['events'] {
  return state.eventLog.map((event, index) => {
    const eventState = timeline[index];
    const prior =
      index === 0 ? createAct3WorldInitialState(state.contentVersion) : timeline[index - 1];
    if (eventState === undefined || prior === undefined)
      throw new Error('World event presentation state is missing');
    const primary = event.destinationLocationId !== null ? prior : eventState;
    const eventLocation = eventState.locations.find(
      (item) => item.locationId === eventState.playerState.locationId,
    );
    const primaryLocation = primary.locations.find(
      (item) => item.locationId === primary.playerState.locationId,
    );
    if (eventLocation === undefined || primaryLocation === undefined)
      throw new Error('World event location cannot be projected');
    const primaryKey = `${primary.sceneId}:${primary.playerState.locationId}`;
    const actionKey = `${eventState.sceneId}:${eventState.playerState.locationId}`;
    const primaryView = scenePresentation(primary, primaryLocation);
    const actionView = scenePresentation(eventState, eventLocation);
    return {
      eventId: event.eventId,
      revision: event.revision,
      actorId: event.actorId,
      actorName: actorName(event.actorId),
      kind: eventKind(event),
      visibility: event.visibility,
      beats: event.beats.map((beat, beatIndex) => ({
        beatIndex,
        kind: beat.kind,
        phase: beat.phase,
        ...beatPresentation(event.actorId, beat.kind),
        ...(beat.kind === 'ambient_voice' ? { speakerName: beat.sourceLabel } : {}),
        speakerDelivery: beat.kind === 'dialogue' ? (beat.delivery ?? null) : null,
        text: beat.text,
        sceneBoundaryKey: beat.phase === 'action_result' ? actionKey : primaryKey,
        scenePresentation: beat.phase === 'action_result' ? actionView : primaryView,
      })),
      sceneBoundaryKey: primaryKey,
      scenePresentation: primaryView,
      destinationSceneBoundaryKey: actionKey,
      destinationScenePresentation: actionView,
    };
  });
}

function currentSceneIndex(
  state: WorldState,
  act: (typeof SIX_ACT_CAMPAIGN_DEFINITIONS)[number],
): number {
  return Math.max(
    0,
    act.opportunities.findIndex((opportunity) => opportunity.sceneId === state.sceneId),
  );
}

function act3ActionView(
  state: WorldState,
  activeOpportunity: (typeof SIX_ACT_CAMPAIGN_DEFINITIONS)[number]['opportunities'][number] | null,
): Act3WorldRuntimeView['action'] {
  const awaitingPlayerResponse = state.campaign.pendingPlayerResponse !== null;
  return {
    phase: state.activeInteraction === null ? 'awaiting_player' : 'awaiting_ai',
    opportunityId: activeOpportunity?.opportunityId ?? null,
    objective: activeOpportunity?.objective ?? objectiveLabel(state),
    dutyBoundary: activeOpportunity?.dutyBoundary ?? '遵守随行亲卫职责。',
    latestFeedback: null,
    canSettle: state.facts['fact.act3.third-visit-decided'] === true,
    awaitingPlayerResponse,
    automaticAdvanceDelayMs:
      state.paused || state.activeInteraction !== null
        ? null
        : awaitingPlayerResponse
          ? CAMPAIGN_PLAYER_RESPONSE_DELAY_MS
          : CAMPAIGN_AUTONOMOUS_DELAY_MS,
    pendingEvidenceInteractionId: null,
  };
}

export function projectAct3WorldView(state: WorldState): Act3WorldRuntimeView {
  const location = state.locations.find((item) => item.locationId === state.playerState.locationId);
  if (location === undefined) throw new Error('World player location cannot be projected');
  const act = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === state.actId);
  if (act === undefined) throw new Error('World campaign act definition is missing');
  const sceneIndex = currentSceneIndex(state, act);
  const activeOpportunity = act.opportunities[sceneIndex] ?? null;
  const scene = scenePresentation(state, location);
  const events = projectWorldEvents(state, replayAct3PresentationTimeline(state));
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
    events,
    relationships: projectRelationships(state, actorName),
    historyEntries: state.attractors
      .filter((item) => item.status === 'satisfied')
      .map((item) => ({
        attractorId: item.attractorId,
        title: ATTRACTOR_TITLES[item.attractorId] ?? '现场节点',
      })),
    originalTextEntries: [],
    duties: state.playerState.dutyIds.map((dutyId) => ({
      dutyId,
      label: DUTY_NAMES[dutyId] ?? '随行亲卫职责',
    })),
    scenePresentation: scene,
    bookPages: [
      {
        pageId: `scene-page.${state.actId}.${state.sceneId}`,
        kind: 'scene',
        actId: act.actId,
        actLabel: act.label,
        actTitle: act.title,
        actOrdinal: act.ordinal,
        folio: { left: 2, right: 3 },
        presentation: scene,
        eventIds: events.map((event) => event.eventId),
        interactive: true,
        visual: legacyActVisual(act.actId),
      },
    ],
    act: {
      actId: act.actId,
      label: act.label,
      title: act.title,
      ordinal: act.ordinal,
      total: SIX_ACT_CAMPAIGN_DEFINITIONS.length,
      sceneIndex,
      sceneTotal: act.opportunities.length,
    },
    media: null,
    ...projectAct3Metrics(state),
    action: act3ActionView(state, activeOpportunity),
    recap: null,
    actRecaps: [],
    biography: state.campaign.biography,
    campaignStatus: state.campaign.completionStatus,
    completed: state.facts['fact.act3.third-visit-decided'] === true,
  };
}
