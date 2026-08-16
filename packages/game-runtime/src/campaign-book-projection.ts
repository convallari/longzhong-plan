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
    };
  }
  if (definition.layout === 'strategy-map') {
    throw new Error('Campaign image media requires an image layout');
  }
  return {
    mediaId: definition.mediaId,
    kind: definition.kind,
    layout: definition.layout,
    src: definition.src,
    alt: definition.alt,
    caption: definition.caption,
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
  readonly eventIds: readonly string[];
}

function scenePageDrafts(
  state: WorldState,
  definition: CampaignActDefinition,
  events: CampaignWorldRuntimeView['events'],
  hasRecap: boolean,
  presentationFactory: PresentationFactory,
): readonly ScenePageDraft[] {
  const drafts = new Map<string, ScenePageDraft>();
  for (const event of events.filter(
    (candidate) => candidate.scenePresentation.actId === definition.actId,
  )) {
    const existing = drafts.get(event.sceneBoundaryKey);
    drafts.set(event.sceneBoundaryKey, {
      boundaryKey: event.sceneBoundaryKey,
      presentation: event.scenePresentation,
      eventIds: [...(existing?.eventIds ?? []), event.eventId],
    });
  }
  if (state.actId === definition.actId && !hasRecap) {
    const current = presentationFactory(
      state,
      definition,
      state.sceneId,
      state.playerState.locationId,
    );
    const key = `${definition.actId}:${state.sceneId}:${state.playerState.locationId}:live`;
    if (!drafts.has(key)) {
      drafts.set(key, { boundaryKey: key, presentation: current, eventIds: [] });
    }
  }
  if (drafts.size === 0) {
    const restored = presentationFactory(
      state,
      definition,
      definition.entrySceneId,
      definition.entryLocationId,
      true,
    );
    drafts.set(`${definition.actId}:restored`, {
      boundaryKey: `${definition.actId}:restored`,
      presentation: restored,
      eventIds: [],
    });
  }
  return [...drafts.values()];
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
    return scenes.some((scene) => scene.presentation.sceneId === placement.sceneId);
  }
  return mediaAnchorEventId(state, media) !== null;
}

type PageWithoutFolio<T = CampaignBookPageView> = T extends CampaignBookPageView
  ? Omit<T, 'folio'>
  : never;

function mediaPage(
  definition: CampaignActDefinition,
  media: CampaignMediaDefinition,
): PageWithoutFolio {
  return {
    ...actMeta(definition),
    pageId: media.pageId,
    kind: 'media',
    media: mediaView(media),
  };
}

function scenePage(
  definition: CampaignActDefinition,
  scene: ScenePageDraft,
  eventIds: readonly string[],
  suffix: string,
  interactive: boolean,
): PageWithoutFolio {
  return {
    ...actMeta(definition),
    pageId: `scene-page.${scene.boundaryKey}${suffix}`,
    kind: 'scene',
    presentation: scene.presentation,
    eventIds,
    interactive,
  };
}

function pagesForScene(
  state: WorldState,
  definition: CampaignActDefinition,
  scene: ScenePageDraft,
  media: readonly CampaignMediaDefinition[],
  hasRecap: boolean,
): readonly PageWithoutFolio[] {
  const current =
    !hasRecap && state.actId === definition.actId && state.sceneId === scene.presentation.sceneId;
  const entryMedia = media.filter((item) => {
    const placement = item.placement;
    return placement.kind === 'scene_entry' && placement.sceneId === scene.presentation.sceneId;
  });
  const anchoredMedia = media
    .map((item) => ({ item, eventId: mediaAnchorEventId(state, item) }))
    .filter(
      (
        entry,
      ): entry is {
        item: CampaignMediaDefinition;
        eventId: NonNullable<ReturnType<typeof mediaAnchorEventId>>;
      } => entry.eventId !== null && scene.eventIds.includes(entry.eventId),
    )
    .sort(
      (left, right) => scene.eventIds.indexOf(left.eventId) - scene.eventIds.indexOf(right.eventId),
    );
  const pages: PageWithoutFolio[] = entryMedia.map((item) => mediaPage(definition, item));
  let eventCursor = 0;
  let suffix = '';
  for (const [index, anchor] of anchoredMedia.entries()) {
    const anchorIndex = scene.eventIds.indexOf(anchor.eventId);
    pages.push(
      scenePage(
        definition,
        scene,
        scene.eventIds.slice(eventCursor, anchorIndex + 1),
        suffix,
        false,
      ),
      mediaPage(definition, anchor.item),
    );
    eventCursor = anchorIndex + 1;
    suffix = `.after.${anchor.item.pageId}`;
    if (index === anchoredMedia.length - 1 && (current || eventCursor < scene.eventIds.length)) {
      pages.push(scenePage(definition, scene, scene.eventIds.slice(eventCursor), suffix, current));
    }
  }
  if (anchoredMedia.length === 0) {
    pages.push(scenePage(definition, scene, scene.eventIds, '', current));
  }
  return pages;
}

function pagesForAct(
  state: WorldState,
  definition: CampaignActDefinition,
  events: CampaignWorldRuntimeView['events'],
  recap: CampaignWorldRuntimeView['actRecaps'][number] | undefined,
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
  const pages: PageWithoutFolio[] = media
    .filter((item) => item.placement.kind === 'act_entry')
    .map((item) => mediaPage(definition, item));
  for (const scene of scenes) {
    pages.push(...pagesForScene(state, definition, scene, media, recap !== undefined));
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
