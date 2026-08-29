import {
  CAMPAIGN_ORIGINAL_TEXTS,
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  SIX_ACT_CAMPAIGN_JOURNAL,
  SIX_ACT_HISTORY_ATTRACTORS,
  characterContinuityProfile,
  type CampaignActDefinition,
} from '@longzhong/chapter-content';
import type { WorldEvent, WorldState } from '@longzhong/contracts';
import {
  CAMPAIGN_AUTONOMOUS_DELAY_MS,
  CAMPAIGN_RESOLVED_HOOK_DELAY_MS,
  SIX_ACT_WORLD_ADAPTERS,
  campaignHookHasPlayerResolution,
} from '@longzhong/game-domain';

import type { CampaignWorldRuntimeView, CampaignWorldScenePresentation } from './world-types';
import { buildCampaignBookPages } from './campaign-book-projection';
import {
  playerFacingCampaignMetricReason,
  playerFacingCampaignResolutionReason,
  playerFacingCampaignText,
} from './campaign-player-language';

const METRIC_LABELS = {
  insight: '洞察',
  execution: '身手',
  coordination: '协同',
  integrity: '信义',
} as const;

const ATTITUDE_LABELS: Readonly<Record<string, string>> = {
  neutral: '按职分相待',
  receptive: '愿意听取',
  wary: '有所保留',
  irritated: '明显不悦',
  hostile: '公开敌意',
};

const DUTY_LABELS: Readonly<Record<string, string>> = {
  'duty.act1.field-verification': '前线核验：分清亲见与推断，将可靠军情带回',
  'duty.act2.messenger-and-escort': '使者核验与护送：核实书信来路，照应徐庶离营',
  'duty.act3.retinue-preparation': '随从整备：照料人马，约束声息，留意求贤行程',
  'duty.act4.outer-arrangements': '草庐外候命：照料人马，守住内外知识边界',
  'duty.act5.order-verification': '军令核验：复诵对象、信号、时序与备用方案',
  'duty.act6.assigned': '博望备战：等待军师按既有表现分派具体职责',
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

function portraitView(characterId: string) {
  return characterContinuityProfile(characterId)?.journalPortrait ?? null;
}

function journalEntryUnlocked(
  state: WorldState,
  definition: (typeof SIX_ACT_CAMPAIGN_JOURNAL)[number],
): boolean {
  const unlock = definition.unlock;
  if (unlock.kind === 'fact') return state.facts[unlock.factId] === true;
  return state.attractors.some(
    (attractor) => attractor.attractorId === unlock.attractorId && attractor.status === 'satisfied',
  );
}

function journalEntryViews(state: WorldState) {
  return SIX_ACT_CAMPAIGN_JOURNAL.filter((definition) =>
    journalEntryUnlocked(state, definition),
  ).map((definition) => ({
    entryId: definition.entryId,
    kind: definition.kind,
    title: definition.title,
    category: definition.category,
    summary: definition.summary,
    context: definition.context,
    significance: definition.significance,
    sourceLabel: definition.sourceLabel,
    knowledgeBoundary: definition.knowledgeBoundary ?? null,
    relatedCharacters: definition.relatedCharacterIds.map((characterId) => ({
      characterId: characterId as WorldState['characterStates'][number]['characterId'],
      characterName: actorName(characterId),
      portrait: portraitView(characterId),
    })),
  }));
}

function journalVisibleCharacterIds(
  state: WorldState,
  entries: ReturnType<typeof journalEntryViews>,
): ReadonlySet<string> {
  const currentOrdinal = SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition.ordinal;
  const visible = new Set(
    SIX_ACT_CAMPAIGN_DEFINITIONS.filter(
      (definition) => definition.ordinal <= currentOrdinal,
    ).flatMap((definition) => definition.participantCharacterIds),
  );
  for (const entry of entries) {
    for (const character of entry.relatedCharacters) visible.add(character.characterId);
  }
  for (const character of state.characterStates) {
    if (
      character.present ||
      character.memoryEventIds.length > 0 ||
      character.trustEvidence.length > 0 ||
      character.unresolvedMatters.some((matter) => matter.playerVisible)
    ) {
      visible.add(character.characterId);
    }
  }
  for (const event of state.eventLog) {
    if (event.actorId !== 'player' && event.actorId !== 'environment') visible.add(event.actorId);
    for (const beat of event.beats) {
      if (beat.kind === 'dialogue') visible.add(beat.speakerId);
    }
  }
  return visible;
}

function projectedBeatKind(event: WorldEvent, beat: WorldEvent['beats'][number]) {
  if (beat.kind === 'system' || event.actionTag.endsWith('.public-evaluation')) return 'system';
  return beat.kind;
}

function projectedBeatText(
  state: WorldState,
  event: WorldEvent,
  beat: WorldEvent['beats'][number],
): string {
  if (beat.kind !== 'system') return beat.text;
  const resolution = state.campaign.actionResolutions.find(
    (item) => item.resultEventId === event.eventId,
  );
  return resolution === undefined ? beat.text : playerFacingCampaignResolutionReason(resolution);
}

function scenePresentation(
  state: WorldState,
  definition: CampaignActDefinition,
  sceneId: string,
  locationId: string,
): CampaignWorldScenePresentation {
  const location = state.locations.find((item) => item.locationId === locationId);
  if (location === undefined) throw new Error('Campaign scene location is missing');
  const current = state.actId === definition.actId && state.sceneId === sceneId;
  const awaitingPlayerResponse = current && state.campaign.pendingPlayerResponse !== null;
  const presentCharacterNames = current
    ? state.characterStates
        .filter((character) => character.present && character.locationId === location.locationId)
        .map((character) => actorName(character.characterId))
    : definition.participantCharacterIds.map(actorName);
  return {
    actId: definition.actId,
    actOrdinal: definition.ordinal,
    sceneId,
    chapterLabel: `${definition.label} · ${definition.title}`,
    observation: location.description,
    presentCharacterNames,
    dutyLabel: state.playerState.dutyIds.length > 0 ? '当前职责仍然有效' : null,
    folio: { left: definition.ordinal * 2, right: definition.ordinal * 2 + 1 },
    interaction: {
      label: awaitingPlayerResponse ? '回应现场' : '直接介入',
      prompt: awaitingPlayerResponse
        ? '在场人物正在等你回应。你可以直接回答，也可以写下此刻采取的行动。'
        : '直接写下想说的话或准备采取的行动。人物与后续事件会接着眼下事实回应。',
      placeholder: awaitingPlayerResponse
        ? '直接回答对方，或写下此刻准备采取的行动。'
        : '说一句话、提出判断，或写下此刻准备采取的行动。',
      maxLength: 1_000,
      submitLabel: awaitingPlayerResponse ? '作出回应' : '介入现场',
    },
  };
}

function presentation(state: WorldState): CampaignWorldScenePresentation {
  const definition = SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition;
  return scenePresentation(state, definition, state.sceneId, state.playerState.locationId);
}

interface ProjectedSceneContext {
  readonly definition: CampaignActDefinition;
  readonly sceneId: string;
  readonly locationId: string;
  readonly restored: boolean;
}

function definitionForEvent(state: WorldState, event: WorldEvent): CampaignActDefinition {
  if (event.sceneContext !== undefined) {
    const explicit = SIX_ACT_CAMPAIGN_DEFINITIONS.find(
      (definition) => definition.actId === event.sceneContext?.actId,
    );
    if (explicit !== undefined) return explicit;
  }
  const completed = state.campaign.actSummaries
    .map((summary) => ({
      summary,
      definition: SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === summary.actId),
    }))
    .find(
      ({ summary, definition }) =>
        definition !== undefined &&
        event.occurredAtMs >= summary.startedAtMs &&
        event.occurredAtMs <= summary.completedAtMs,
    )?.definition;
  return completed ?? SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition;
}

function eventSceneContext(state: WorldState, event: WorldEvent): ProjectedSceneContext {
  const definition = definitionForEvent(state, event);
  if (event.sceneContext !== undefined) {
    return {
      definition,
      sceneId: event.sceneContext.sceneId,
      locationId: event.sceneContext.locationId,
      restored: false,
    };
  }
  return {
    definition,
    sceneId: definition.entrySceneId,
    locationId: definition.entryLocationId,
    restored: true,
  };
}

function eventView(
  state: WorldState,
  event: WorldEvent,
): CampaignWorldRuntimeView['events'][number] {
  const context = eventSceneContext(state, event);
  const scene = scenePresentation(state, context.definition, context.sceneId, context.locationId);
  const boundary = `${context.definition.actId}:${context.sceneId}:${context.locationId}:${context.restored ? 'restored' : 'live'}`;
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
              ? event.kind === 'player_utterance'
                ? 'dialogue'
                : 'narration'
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
        text: projectedBeatText(state, event, beat),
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

function relationshipViews(
  state: WorldState,
  locationId: string,
  visibleCharacterIds: ReadonlySet<string>,
) {
  return state.characterStates
    .filter((character) => visibleCharacterIds.has(character.characterId))
    .map((character) => {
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
        portrait: portraitView(character.characterId),
        recentEvidence: character.trustEvidence
          .slice(-5)
          .map((item) => ({ summary: item.summary })),
        visibleOpenMatters: character.unresolvedMatters
          .filter((matter) => matter.playerVisible && matter.status === 'open')
          .map((matter) => matter.summary),
      };
    });
}

function recapViews(state: WorldState) {
  return state.campaign.actSummaries.map((summary) => {
    const definition = SIX_ACT_CAMPAIGN_DEFINITIONS.find((item) => item.actId === summary.actId);
    if (definition === undefined) throw new Error('Campaign recap act definition is missing');
    return {
      actId: summary.actId,
      actLabel: definition.label,
      actTitle: definition.title,
      actOrdinal: definition.ordinal,
      status: summary.status,
      text:
        summary.text === null
          ? null
          : playerFacingCampaignText(
              summary.text,
              '本幕亲历已经收录；职责结果与实际代价列在下方。',
            ),
      facts: summary.facts.map((fact) => ({
        sourceId: fact.sourceId,
        category: fact.category,
        text: playerFacingCampaignText(fact.text, '这项本幕记录已经收录。'),
      })),
    };
  });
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

function originalTextViews(state: WorldState) {
  return CAMPAIGN_ORIGINAL_TEXTS.filter((entry) => entry.actId === state.actId).map((entry) => ({
    originalTextId: entry.originalTextId,
    actId: entry.actId,
    title: entry.title,
    scopeNote: entry.scopeNote,
    paragraphs: entry.paragraphs,
    sourceWork: entry.sourceWork,
    sourceChapter: entry.sourceChapter,
    sourceChapterTitle: entry.sourceChapterTitle,
    sourceEdition: entry.sourceEdition,
    sourceUrl: entry.sourceUrl,
  }));
}

function dutyViews(state: WorldState) {
  const assignmentReason = state.facts['fact.act6.assignment-reason'];
  return state.playerState.dutyIds.map((dutyId) => ({
    dutyId,
    label:
      DUTY_LABELS[dutyId] ??
      (typeof assignmentReason === 'string'
        ? `当前职责；委派依据：${assignmentReason}`
        : '当前职责'),
  }));
}

function unresolvedEvidenceInteraction(state: WorldState) {
  if (state.activeInteraction !== null) return null;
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
  hook: ReturnType<ReturnType<typeof SIX_ACT_WORLD_ADAPTERS.get>['currentHook']>,
) {
  const pendingEvidenceInteractionId = unresolvedEvidenceInteraction(state);
  const awaitingPlayerResponse = state.campaign.pendingPlayerResponse !== null;
  const playerOwned = hook?.participation === 'player_owned';
  const playerResolutionAccepted =
    hook === null ? false : campaignHookHasPlayerResolution(state, hook);
  const latest = state.campaign.actionResolutions.at(-1);
  const definition = SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition;
  const exit = definition.exitAttractorId;
  const canSettle =
    state.activeInteraction === null &&
    !awaitingPlayerResponse &&
    pendingEvidenceInteractionId === null &&
    state.attractors.find((item) => item.attractorId === exit)?.status === 'satisfied';
  const recapExists = state.campaign.actSummaries.some((item) => item.actId === state.actId);
  const awaitingAi = state.activeInteraction !== null || pendingEvidenceInteractionId !== null;
  return {
    phase: recapExists
      ? ('ready_for_recap' as const)
      : awaitingAi
        ? ('awaiting_ai' as const)
        : hook?.isRemediation === true
          ? ('repair_available' as const)
          : canSettle
            ? ('scene_can_advance' as const)
            : ('awaiting_player' as const),
    latestFeedback: latest === undefined ? null : playerFacingCampaignResolutionReason(latest),
    canSettle: !state.paused && !recapExists && canSettle,
    awaitingPlayerResponse,
    automaticAdvanceDelayMs:
      state.paused || recapExists || awaitingAi
        ? null
        : canSettle
          ? 0
          : playerOwned && playerResolutionAccepted
            ? CAMPAIGN_RESOLVED_HOOK_DELAY_MS
            : CAMPAIGN_AUTONOMOUS_DELAY_MS,
    pendingEvidenceInteractionId,
  };
}

export function projectCampaignWorldView(state: WorldState): CampaignWorldRuntimeView {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const definition = adapter.definition;
  const hook = adapter.currentHook(state);
  const scene = presentation(state);
  const location = state.locations.find(
    (item) => item.locationId === state.playerState.locationId,
  )!;
  const recap = state.campaign.actSummaries.find((item) => item.actId === state.actId);
  const events = state.eventLog.map((event) => eventView(state, event));
  const recaps = recapViews(state);
  const pages = buildCampaignBookPages(state, events, recaps, scenePresentation);
  const journalEntries = journalEntryViews(state);
  const visibleCharacterIds = journalVisibleCharacterIds(state, journalEntries);
  const currentMedia = [...pages]
    .reverse()
    .find((page) => page.kind === 'media' && page.actId === definition.actId);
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
    relationships: relationshipViews(state, location.locationId, visibleCharacterIds),
    historyEntries: historyViews(state),
    journalEntries,
    originalTextEntries: originalTextViews(state),
    duties: dutyViews(state),
    scenePresentation: scene,
    bookPages: pages,
    act: {
      actId: definition.actId,
      label: definition.label,
      title: definition.title,
      ordinal: definition.ordinal,
      total: SIX_ACT_CAMPAIGN_DEFINITIONS.length,
    },
    media: currentMedia?.kind === 'media' ? currentMedia.media : null,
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
      reason: playerFacingCampaignMetricReason(state, evidence.evidenceId, evidence.reason),
      priorValue: evidence.resultingValue - evidence.delta,
      resultingValue: evidence.resultingValue,
    })),
    action: actionView(state, hook),
    recap:
      recap === undefined
        ? null
        : {
            ...recaps.find((item) => item.actId === recap.actId)!,
          },
    actRecaps: recaps,
    biography: state.campaign.biography,
    campaignStatus: state.campaign.completionStatus,
    completed: recap !== undefined,
  };
}
