import {
  SIX_ACT_CAMPAIGN_DEFINITIONS,
  campaignMediaForAct,
  type CampaignActDefinition,
  type CampaignMediaDefinition,
} from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';
import { SIX_ACT_WORLD_ADAPTERS } from '@longzhong/game-domain';

import type {
  CampaignBookPageView,
  CampaignWorldMediaView,
  CampaignWorldRuntimeView,
  CampaignWorldScenePresentation,
} from './world-types';

type PresentationFactory = (
  state: WorldState,
  definition: CampaignActDefinition,
  sceneId: string,
  locationId: string,
  restored?: boolean,
) => CampaignWorldScenePresentation;

function mediaView(definition: CampaignMediaDefinition): CampaignWorldMediaView {
  if (definition.kind === 'strategy_map') {
    if (definition.layout !== 'strategy-map') {
      throw new Error('Campaign strategy media requires the strategy-map layout');
    }
    return {
      mediaId: definition.mediaId,
      kind: definition.kind,
      layout: definition.layout,
      alt: definition.alt,
      caption: definition.caption,
      narrative: definition.narrative,
    };
  }
  if (definition.layout === 'strategy-map') {
    throw new Error('Campaign page media requires an image layout');
  }
  if (definition.kind === 'placeholder') {
    return {
      mediaId: definition.mediaId,
      kind: definition.kind,
      layout: definition.layout,
      alt: definition.alt,
      caption: definition.caption,
      narrative: definition.narrative,
      brief: definition.brief,
    };
  }
  return {
    mediaId: definition.mediaId,
    kind: definition.kind,
    layout: definition.layout,
    src: definition.src,
    alt: definition.alt,
    caption: definition.caption,
    narrative: definition.narrative,
    objectPosition: definition.objectPosition,
  };
}

function actMeta(definition: CampaignActDefinition) {
  return {
    actId: definition.actId,
    actLabel: definition.label,
    actTitle: definition.title,
    actOrdinal: definition.ordinal,
  };
}

interface ScenePageDraft {
  readonly boundaryKey: string;
  readonly presentation: CampaignWorldScenePresentation;
  readonly events: CampaignWorldRuntimeView['events'];
  readonly sceneIds: readonly string[];
}

function scenePageDrafts(
  state: WorldState,
  definition: CampaignActDefinition,
  events: CampaignWorldRuntimeView['events'],
  hasRecap: boolean,
  presentationFactory: PresentationFactory,
): readonly ScenePageDraft[] {
  const actEvents = events.filter(
    (candidate) => candidate.scenePresentation.actId === definition.actId,
  );
  const current = state.actId === definition.actId && !hasRecap;
  const pagePresentation = current
    ? presentationFactory(state, definition, state.sceneId, state.playerState.locationId)
    : (actEvents.at(-1)?.scenePresentation ??
      presentationFactory(
        state,
        definition,
        definition.entrySceneId,
        definition.entryLocationId,
        true,
      ));
  return [
    {
      boundaryKey: `${definition.actId}:workbench`,
      presentation: pagePresentation,
      events: actEvents,
      sceneIds: [
        ...new Set([
          ...actEvents.map((event) => event.scenePresentation.sceneId),
          pagePresentation.sceneId,
        ]),
      ],
    },
  ];
}

function mediaAnchorEventId(state: WorldState, definition: CampaignMediaDefinition) {
  const placement = definition.placement;
  if (placement.kind !== 'attractor') return null;
  return (
    state.attractors.find((item) => item.attractorId === placement.attractorId)
      ?.satisfiedByEventId ?? null
  );
}

function mediaIsUnlocked(
  state: WorldState,
  media: CampaignMediaDefinition,
  scenes: readonly ScenePageDraft[],
): boolean {
  if (media.placement.kind === 'act_entry') return true;
  const placement = media.placement;
  if (placement.kind === 'scene_entry') {
    return scenes.some((scene) => scene.sceneIds.includes(placement.sceneId));
  }
  return mediaAnchorEventId(state, media) !== null;
}

type PageWithoutFolio<T = CampaignBookPageView> = T extends CampaignBookPageView
  ? Omit<T, 'folio'>
  : never;

function mediaPage(
  definition: CampaignActDefinition,
  media: CampaignMediaDefinition,
  priorRecap: CampaignWorldRuntimeView['actRecaps'][number] | null = null,
): PageWithoutFolio {
  return {
    ...actMeta(definition),
    pageId: media.pageId,
    kind: 'media',
    media: mediaView(media),
    role: media.role,
    priorRecap,
  };
}

function scenePage(
  definition: CampaignActDefinition,
  scene: ScenePageDraft,
  events: CampaignWorldRuntimeView['events'],
  suffix: string,
  interactive: boolean,
  visual: CampaignMediaDefinition,
): PageWithoutFolio {
  return {
    ...actMeta(definition),
    pageId: `scene-page.${scene.boundaryKey}${suffix}`,
    kind: 'scene',
    presentation: interactive
      ? scene.presentation
      : (events.at(-1)?.scenePresentation ?? scene.presentation),
    eventIds: events.map((event) => event.eventId),
    interactive,
    visual: mediaView(visual),
  };
}

interface MediaBreak {
  readonly item: CampaignMediaDefinition;
  readonly position: number;
  readonly priority: number;
}

function mediaBreak(
  state: WorldState,
  scene: ScenePageDraft,
  item: CampaignMediaDefinition,
): MediaBreak | null {
  const placement = item.placement;
  if (placement.kind === 'act_entry') return null;
  if (placement.kind === 'scene_entry') {
    const eventIndex = scene.events.findIndex(
      (event) => event.scenePresentation.sceneId === placement.sceneId,
    );
    if (eventIndex >= 0) return { item, position: eventIndex, priority: 0 };
    return scene.presentation.sceneId === placement.sceneId
      ? { item, position: scene.events.length, priority: 0 }
      : null;
  }
  const eventId = mediaAnchorEventId(state, item);
  const eventIndex = scene.events.findIndex((event) => event.eventId === eventId);
  return eventIndex < 0 ? null : { item, position: eventIndex + 1, priority: 1 };
}

function pagesForScene(
  state: WorldState,
  definition: CampaignActDefinition,
  scene: ScenePageDraft,
  media: readonly CampaignMediaDefinition[],
  hasRecap: boolean,
  initialVisual: CampaignMediaDefinition,
): readonly PageWithoutFolio[] {
  const current = !hasRecap && state.actId === definition.actId;
  const breaks = media
    .map((item) => mediaBreak(state, scene, item))
    .filter((item): item is MediaBreak => item !== null)
    .sort((left, right) => left.position - right.position || left.priority - right.priority);
  const pages: PageWithoutFolio[] = [];
  let eventCursor = 0;
  let suffix = '';
  let visual = initialVisual;
  for (const item of breaks) {
    if (item.position > eventCursor) {
      pages.push(
        scenePage(
          definition,
          scene,
          scene.events.slice(eventCursor, item.position),
          suffix,
          false,
          visual,
        ),
      );
    }
    pages.push(mediaPage(definition, item.item));
    eventCursor = item.position;
    suffix = `.after.${item.item.pageId}`;
    visual = item.item;
  }
  if (current || eventCursor < scene.events.length || pages.length === 0) {
    pages.push(
      scenePage(definition, scene, scene.events.slice(eventCursor), suffix, current, visual),
    );
  }
  return pages;
}

function pagesForAct(
  state: WorldState,
  definition: CampaignActDefinition,
  events: CampaignWorldRuntimeView['events'],
  recap: CampaignWorldRuntimeView['actRecaps'][number] | undefined,
  priorRecap: CampaignWorldRuntimeView['actRecaps'][number] | undefined,
  presentationFactory: PresentationFactory,
): readonly PageWithoutFolio[] {
  const scenes = scenePageDrafts(
    state,
    definition,
    events,
    recap !== undefined,
    presentationFactory,
  );
  const media = campaignMediaForAct(definition.actId).filter((item) =>
    mediaIsUnlocked(state, item, scenes),
  );
  const intro = media.find(
    (item) => item.role === 'act_intro' && item.placement.kind === 'act_entry',
  );
  if (intro === undefined) throw new TypeError(`Campaign act ${definition.actId} has no intro`);
  const pages: PageWithoutFolio[] = [mediaPage(definition, intro, priorRecap ?? null)];
  for (const scene of scenes) {
    pages.push(...pagesForScene(state, definition, scene, media, recap !== undefined, intro));
  }
  const placedIds = new Set(pages.map((page) => page.pageId));
  pages.push(
    ...media
      .filter((item) => !placedIds.has(item.pageId))
      .map((item) => mediaPage(definition, item)),
  );
  if (recap !== undefined) {
    pages.push({
      ...actMeta(definition),
      pageId: `recap-page.${definition.actId}`,
      kind: 'recap',
      recap,
      current: state.actId === definition.actId,
    });
  }
  return pages;
}

export function buildCampaignBookPages(
  state: WorldState,
  events: CampaignWorldRuntimeView['events'],
  recaps: CampaignWorldRuntimeView['actRecaps'],
  presentationFactory: PresentationFactory,
): readonly CampaignBookPageView[] {
  const currentOrdinal = SIX_ACT_WORLD_ADAPTERS.get(state.actId).definition.ordinal;
  const drafts = SIX_ACT_CAMPAIGN_DEFINITIONS.filter(
    (definition) => definition.ordinal <= currentOrdinal,
  ).flatMap((definition) =>
    pagesForAct(
      state,
      definition,
      events,
      recaps.find((recap) => recap.actId === definition.actId),
      recaps.find((recap) => recap.actOrdinal === definition.ordinal - 1),
      presentationFactory,
    ),
  );
  return drafts.map(
    (page, index) =>
      ({
        ...page,
        folio: { left: index * 2 + 2, right: index * 2 + 3 },
      }) as CampaignBookPageView,
  );
}
