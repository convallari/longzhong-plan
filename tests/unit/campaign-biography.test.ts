import { describe, expect, it } from 'vitest';

import { SIX_ACT_HISTORY_ATTRACTORS } from '../../packages/chapter-content/src/index';
import { parseWorldState, stableId } from '../../packages/contracts/src/index';

import {
  SIX_ACT_WORLD_ADAPTERS,
  buildActRecapRequest,
  buildCampaignBiographyRequest,
  commitActRecap,
  commitCampaignBiography,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
  markActRecapFailed,
} from '../../packages/game-domain/src/index';

function prose(length: number, ending = '。') {
  return `${'亲卫守责据实而行'.repeat(Math.ceil((length - 1) / 8)).slice(0, length - 1)}${ending}`;
}

function responseFor(request: ReturnType<typeof buildActRecapRequest>, text: string) {
  return {
    contractVersion: 1 as const,
    requestId: request.requestId,
    paragraphs: [{ text, citedSourceIds: request.facts.map((fact) => fact.sourceId) }],
  };
}

function settleAct(state = createCampaignWorldInitialState()) {
  const adapter = SIX_ACT_WORLD_ADAPTERS.get(state.actId);
  const definitions = SIX_ACT_HISTORY_ATTRACTORS.filter((item) => item.actId === state.actId);
  const events = definitions.map((definition, index) => {
    const revision = state.revision + index + 1;
    return {
      eventId: stableId.domainEvent(`event.summary.${state.actId}.${index + 1}`),
      revision,
      occurredAtMs: state.simulationTimeMs + (index + 1) * 1_000,
      kind: 'history_anchor' as const,
      visibility: 'character_experience' as const,
      actorId: definition.ownerCharacterId ?? ('environment' as const),
      audienceCharacterIds: [],
      actionTag: `world-action.${definition.attractorId.replace('attractor.', '')}`,
      beats: [
        {
          kind: 'stage_direction' as const,
          phase: 'action_result' as const,
          text: definition.label,
        },
      ],
      destinationLocationId: null,
      establishedCharacterIds: [],
      interactionId: null,
      rootEventId: null,
      turnRole: 'scene_action' as const,
    };
  });
  const byAttractor = new Map(
    definitions.map((definition, index) => [definition.attractorId, events[index]!.eventId]),
  );
  const withMilestones = parseWorldState({
    ...state,
    revision: state.revision + events.length,
    simulationTimeMs: state.simulationTimeMs + events.length * 1_000,
    eventLog: [...state.eventLog, ...events],
    attractors: state.attractors.map((item) =>
      byAttractor.has(item.attractorId)
        ? {
            ...item,
            status: 'satisfied' as const,
            pressure: 100,
            satisfiedByEventId: byAttractor.get(item.attractorId),
          }
        : item,
    ),
    campaign: {
      ...state.campaign,
      completedOpportunityIds: state.campaign.completedOpportunityIds,
    },
  });
  return adapter.complete(withMilestones);
}

function sixReadyRecaps() {
  let state = createCampaignWorldInitialState();
  for (let ordinal = 1; ordinal <= 6; ordinal += 1) {
    state = settleAct(state);
    const request = buildActRecapRequest(state, state.actId);
    state = commitActRecap(state, request, responseFor(request, prose(120)));
    if (ordinal < 6) state = enterNextCampaignAct(state);
  }
  return state;
}

describe('campaign recaps and biography', () => {
  it('stores a completed recap and never regenerates it on reload', () => {
    const settled = settleAct();
    const request = buildActRecapRequest(settled, settled.actId);
    const ready = commitActRecap(settled, request, responseFor(request, prose(120)));

    expect(ready.campaign.actSummaries[0]?.text).toBe(prose(120));
    expect(() => buildActRecapRequest(ready, ready.actId)).toThrow(/already written/i);
  });

  it('persists recap prose outside the suggested length range', () => {
    for (const text of [prose(20), prose(240)]) {
      const settled = settleAct();
      const request = buildActRecapRequest(settled, settled.actId);
      const ready = commitActRecap(settled, request, responseFor(request, text));

      expect(ready.campaign.actSummaries[0]).toMatchObject({ status: 'ready', text });
    }
  });

  it('rejects a recap request that does not exactly match the locally frozen facts', () => {
    const settled = settleAct();
    const request = buildActRecapRequest(settled, settled.actId);
    const forged = { ...request, facts: request.facts.slice(1) };
    expect(() => commitActRecap(settled, forged, responseFor(forged, prose(120)))).toThrow(
      /frozen local facts/i,
    );
  });

  it('allows next-act transition after recap failure while preserving pending facts', () => {
    const settled = settleAct();
    const failed = markActRecapFailed(settled, settled.actId);
    const next = enterNextCampaignAct(failed);

    expect(next.actId).toBe('act2.xushu-departure');
    expect(next.campaign.actSummaries[0]).toMatchObject({ status: 'failed', text: null });
    expect(next.campaign.actSummaries[0]!.facts.length).toBeGreaterThan(0);
  });

  it('keeps the chapter biography pending until all six recaps are ready', () => {
    let state = sixReadyRecaps();

    expect(state.campaign.completionStatus).toBe('biography_pending');
    const request = buildCampaignBiographyRequest(state);
    state = commitCampaignBiography(state, request, {
      contractVersion: 1,
      requestId: request.requestId,
      paragraphs: [
        { text: prose(800), citedSourceIds: request.facts.map((fact) => fact.sourceId) },
      ],
    });
    expect(state.campaign.completionStatus).toBe('completed');
    expect(state.campaign.biography.text?.length).toBe(800);
    expect(() => buildCampaignBiographyRequest(state)).toThrow(/already written/i);
  });

  it('persists biography prose outside the suggested length range', () => {
    for (const text of [prose(120), prose(1_200)]) {
      const state = sixReadyRecaps();
      const request = buildCampaignBiographyRequest(state);
      const ready = commitCampaignBiography(state, request, {
        contractVersion: 1,
        requestId: request.requestId,
        paragraphs: [{ text, citedSourceIds: request.facts.map((fact) => fact.sourceId) }],
      });

      expect(ready.campaign.biography).toMatchObject({ status: 'ready', text });
    }
  });

  it('freezes all three hard historical nodes as independent recap sources', () => {
    let state = createCampaignWorldInitialState();
    const hardSources: string[] = [];
    for (let ordinal = 1; ordinal <= 6; ordinal += 1) {
      state = settleAct(state);
      hardSources.push(
        ...state.campaign.actSummaries
          .at(-1)!
          .facts.filter((fact) => fact.category === 'hard_node')
          .map((fact) => fact.sourceId),
      );
      if (ordinal < 6) state = enterNextCampaignAct(markActRecapFailed(state, state.actId));
    }

    expect(hardSources).toEqual([
      'summary-source.act2.xushu-leaves.hard-node',
      'summary-source.act4.kongming-serves.hard-node',
      'summary-source.act6.public-victory',
    ]);
  });
});

describe('campaign biography provenance', () => {
  it('rejects saved biography provenance that is unknown or incomplete', () => {
    let state = createCampaignWorldInitialState();
    for (let ordinal = 1; ordinal <= 6; ordinal += 1) {
      state = settleAct(state);
      const recapRequest = buildActRecapRequest(state, state.actId);
      state = commitActRecap(state, recapRequest, responseFor(recapRequest, prose(120)));
      if (ordinal < 6) state = enterNextCampaignAct(state);
    }
    const biographyRequest = buildCampaignBiographyRequest(state);
    const firstSource = biographyRequest.facts[0]!.sourceId;

    expect(() =>
      parseWorldState({
        ...state,
        campaign: {
          ...state.campaign,
          biography: {
            status: 'ready',
            text: prose(800),
            citedSourceIds: [firstSource, 'summary-source.invented'],
          },
          completionStatus: 'completed',
        },
      }),
    ).toThrow(/unknown source/i);

    expect(() =>
      parseWorldState({
        ...state,
        campaign: {
          ...state.campaign,
          biography: {
            status: 'ready',
            text: prose(800),
            citedSourceIds: [firstSource],
          },
          completionStatus: 'completed',
        },
      }),
    ).toThrow(/required source/i);
  });
});
