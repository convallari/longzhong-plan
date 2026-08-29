import { describe, expect, it } from 'vitest';

import { CampaignWorldController } from '../../apps/game-web/src/controller';
import { campaignMediaForAct } from '../../packages/chapter-content/src/index';
import {
  parseCampaignEvidenceAssessmentResponse,
  parseNarrativeSummaryResponse,
  stableId,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type CampaignActionEvidencePort,
  type CampaignEvidenceAssessmentRequest,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type NarrativeSummaryPort,
  type NarrativeSummaryRequest,
  type NarrativeSummaryResponse,
} from '../../packages/contracts/src/index';
import {
  MemoryWorldSavePort,
  createCampaignWorldRuntime,
  type CampaignBookPageView,
  type CampaignWorldRuntimeView,
} from '../../packages/game-runtime/src/index';
import { AcceptingWorldAi, acceptingResponse } from './support/game-web-world-session-support';

describe('six-act campaign media', () => {
  it('starts the third act with its own clear Longzhong artwork', () => {
    const media = campaignMediaForAct('act3.two-visits');
    const intro = media.find((item) => item.role === 'act_intro');

    expect(intro).toMatchObject({
      pageId: 'media-page.act3.longzhong-clear',
      mediaId: 'art.act3.longzhong-clear',
      src: '/assets/art/lz_act03_longzhong_clear_v001.png',
    });
    expect(media.map((item) => item.mediaId)).not.toContain('art.act2.xushu-farewell');
    expect(media.filter((item) => item.mediaId === 'art.act3.longzhong-clear')).toHaveLength(1);
  });
});

class DutyWaitingWorldAi extends AcceptingWorldAi {
  private declaredWait = false;

  override async evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (this.declaredWait) return super.evolveWorld(request);
    this.requests.push(request);
    const openAction = request.allowedActions.find((action) => action.completion === 'open')!;
    const response = acceptingResponse(request, openAction);
    this.declaredWait = true;
    return {
      ...response,
      beats: [
        ...response.beats,
        {
          kind: 'dialogue',
          phase: 'current_scene',
          speakerId: request.actor.characterId,
          addressedCharacterIds: ['player'],
          text: '此刻轮到你按亲卫职责作答。',
        },
      ],
      playerResponseExpectation: 'duty_required',
    };
  }
}

class NetworkUnavailableCampaignWorldAi extends AcceptingWorldAi {
  failedRequests: AiWorldEvolutionRequest[] = [];

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (request.playerInput === undefined) return super.evolveWorld(request);
    this.failedRequests.push(request);
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

class RecoveringCampaignWorldAi extends AcceptingWorldAi {
  available = false;

  override evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    if (!this.available && request.playerInput !== undefined) {
      return Promise.reject(new TypeError('Failed to fetch'));
    }
    const action = request.allowedActions[0]!;
    return Promise.resolve({ ...acceptingResponse(request, action), evidence: [] });
  }
}

class NetworkUnavailableArbitrationAi extends AcceptingWorldAi {
  failedRequestCount = 0;

  override arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    void request;
    this.failedRequestCount += 1;
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

class NetworkUnavailableEvidencePort implements CampaignActionEvidencePort {
  failedRequestCount = 0;

  assess(): ReturnType<CampaignActionEvidencePort['assess']> {
    this.failedRequestCount += 1;
    return Promise.reject(new TypeError('Failed to fetch'));
  }
}

function exactProse(length: number): string {
  const sentence = '无名亲卫守其职分，据亲见复命，失误与补救皆照实记下，不夺谋臣名将之功。';
  return sentence.repeat(Math.ceil(length / sentence.length)).slice(0, length - 1) + '。';
}

class DeterministicSummaryPort implements NarrativeSummaryPort {
  readonly requests: NarrativeSummaryRequest[] = [];

  async summarize(request: NarrativeSummaryRequest) {
    this.requests.push(request);
    return parseNarrativeSummaryResponse(request, {
      contractVersion: 1,
      requestId: request.requestId,
      paragraphs: [
        {
          text: exactProse(request.kind === 'act_recap' ? 120 : 800),
          citedSourceIds: request.facts.map((fact) => fact.sourceId),
        },
      ],
    });
  }
}

class CommitRejectedSummaryPort implements NarrativeSummaryPort {
  readonly requests: NarrativeSummaryRequest[] = [];

  summarize(request: NarrativeSummaryRequest): Promise<NarrativeSummaryResponse> {
    this.requests.push(request);
    return Promise.resolve({
      contractVersion: 1,
      requestId: request.requestId,
      paragraphs: [{ text: exactProse(120), citedSourceIds: [] }],
    } as unknown as NarrativeSummaryResponse);
  }
}

class DeterministicEvidencePort implements CampaignActionEvidencePort {
  readonly requests: CampaignEvidenceAssessmentRequest[] = [];

  constructor(private readonly mode: 'reliable' | 'no_effect' = 'reliable') {}

  assess(request: CampaignEvidenceAssessmentRequest) {
    this.requests.push(request);
    return Promise.resolve(
      parseCampaignEvidenceAssessmentResponse(request, {
        contractVersion: request.contractVersion,
        requestId: request.requestId,
        basedOnRevision: request.worldRevision,
        interactionId: request.interactionId,
        claims:
          this.mode === 'reliable'
            ? [
                {
                  category: 'observation',
                  level: 'reliable',
                  dutyRelevance: 'direct',
                  sourceEventIds: request.subjectEventIds,
                  rationale: '亲卫依据现场可复查的旗号与退路作出可靠核验。',
                  remediationNeeded: false,
                },
              ]
            : [],
        noClaimReason: this.mode === 'no_effect' ? '这次表达没有形成可复查的职责行动。' : null,
        noClaimOutcome: this.mode === 'no_effect' ? 'expression_only' : null,
        personalCost: null,
      }),
    );
  }
}

describe('campaign interrupted action recovery', () => {
  it('finishes the active interaction before assessing its player-action evidence', async () => {
    const ai = new RecoveringCampaignWorldAi();
    const evidence = new DeterministicEvidencePort();
    const controller = controllerWith(evidence, new DeterministicSummaryPort(), ai);
    await controller.startNew(stableId.saveSlot('slot.controller.recover-player-action'));
    await controller.openAct();
    const interaction = await controller.recordPlayerInput('我去传令。', 'action');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'Failed to fetch',
    );
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      interactionStage: 'awaiting_reactions',
      action: { pendingEvidenceInteractionId: null },
    });

    ai.available = true;
    await expect(controller.retryEvolution()).resolves.toMatchObject({
      paused: false,
      interactionStage: null,
      action: { pendingEvidenceInteractionId: null },
    });
    expect(evidence.requests).toHaveLength(1);
  });
});

function controllerWith(
  evidencePort: CampaignActionEvidencePort = new DeterministicEvidencePort(),
  summaryPort: NarrativeSummaryPort = new DeterministicSummaryPort(),
  worldAi = new AcceptingWorldAi(),
) {
  let command = 0;
  let request = 0;
  return new CampaignWorldController(
    new MemoryWorldSavePort(),
    { nowMs: () => 10_000 + command },
    () => stableId.command(`command.controller.open.${++command}`),
    () => stableId.request(`request.controller.open.${++request}`),
    worldAi,
    summaryPort,
    evidencePort,
  );
}

function isScenePage(
  page: CampaignBookPageView,
): page is Extract<CampaignBookPageView, { readonly kind: 'scene' }> {
  return page.kind === 'scene';
}

async function advanceToSettlement(controller: CampaignWorldController) {
  for (let step = 0; step < 80; step += 1) {
    const view = controller.snapshot();
    if (view.action.canSettle) return view;
    if (
      ['awaiting_player', 'repair_available'].includes(view.action.phase) &&
      view.action.automaticAdvanceDelayMs === null
    ) {
      const interaction =
        await controller.recordPlayerInput('我依据眼前事实作出判断，并在职责范围内行动。');
      await controller.runInteraction(interaction.arbitrationRequest);
    } else {
      await controller.tick(25_000);
    }
  }
  const stopped = controller.snapshot();
  throw new Error(
    `Campaign act ${stopped.act.actId} stopped at ${stopped.sceneId} revision ${stopped.revision}: ${JSON.stringify({ paused: stopped.paused, phase: stopped.action.phase, delay: stopped.action.automaticAdvanceDelayMs, interaction: stopped.interactionStage, history: stopped.historyEntries.map((entry) => entry.attractorId) })}`,
  );
}

async function advanceCurrentAct(controller: CampaignWorldController) {
  await advanceToSettlement(controller);
  return controller.settleAct();
}

function expectOpeningCampaign(view: CampaignWorldRuntimeView) {
  expect(view.originalTextEntries).toEqual([
    expect.objectContaining({
      actId: 'act1.xinye-trial',
      sourceChapter: '第三十六回',
      paragraphs: expect.arrayContaining([expect.stringContaining('八门金锁阵')]),
    }),
  ]);
  expect(view.bookPages.map((page) => page.pageId)).toEqual([
    'media-page.act1.newye-establishing',
    expect.stringContaining('scene-page.act1.xinye-trial'),
  ]);
  expect(view.bookPages[0]).toEqual(
    expect.objectContaining({
      kind: 'media',
      actId: 'act1.xinye-trial',
      role: 'act_intro',
      priorRecap: null,
      folio: { left: 2, right: 3 },
    }),
  );
  expect(view.bookPages.filter(isScenePage)).toEqual([
    expect.objectContaining({
      visual: expect.objectContaining({ mediaId: 'art.act1.bamen-formation' }),
    }),
  ]);
}

function expectSettledAct(view: CampaignWorldRuntimeView) {
  expect(view.recap?.status).toBe('ready');
  expect(view.originalTextEntries).toEqual(
    expect.arrayContaining([expect.objectContaining({ actId: view.act.actId })]),
  );
  expect(view.bookPages.at(-1)).toEqual(
    expect.objectContaining({ kind: 'recap', actId: view.act.actId, visual: expect.any(Object) }),
  );
  const actPages = view.bookPages.filter((page) => page.actId === view.act.actId);
  expect(actPages.map((page) => page.kind)).toEqual(['media', 'scene', 'recap']);
  expect(actPages[0]).toEqual(expect.objectContaining({ role: 'act_intro' }));
  expect(view.events.at(-1)?.beats).toEqual([expect.objectContaining({ kind: 'system' })]);
}

async function enterAndExpectNextAct(
  controller: CampaignWorldController,
  view: CampaignWorldRuntimeView,
  ordinal: number,
) {
  const previousPageIds = view.bookPages.map((page) => page.pageId);
  const entered = await controller.enterNextAct();
  expect(entered.act.ordinal).toBe(ordinal + 1);
  const opening = await controller.openAct();
  expect(opening.evolved).toBe(true);
  const next = opening.view;
  expect(next.originalTextEntries).toEqual([
    expect.objectContaining({ actId: next.act.actId, paragraphs: expect.any(Array) }),
  ]);
  expect(next.bookPages.slice(0, previousPageIds.length).map((page) => page.pageId)).toEqual(
    previousPageIds,
  );
  const introPage = next.bookPages.find(
    (page) => page.kind === 'media' && page.actId === next.act.actId && page.role === 'act_intro',
  );
  expect(introPage).toEqual(
    expect.objectContaining({
      priorRecap: expect.objectContaining({ actOrdinal: ordinal }),
    }),
  );
  expect(next.bookPages.at(-1)).toEqual(
    expect.objectContaining({
      kind: 'scene',
      actId: next.act.actId,
      interactive: true,
      visual: expect.any(Object),
    }),
  );
  return next;
}

describe('campaign provider failure boundaries', () => {
  it('marks the recap failed when its post-fetch commit rejects', async () => {
    const summary = new CommitRejectedSummaryPort();
    const controller = controllerWith(new DeterministicEvidencePort(), summary);
    await controller.startNew(stableId.saveSlot('slot.controller.recap-commit-failure'));
    await controller.openAct();
    await advanceToSettlement(controller);

    await expect(controller.settleAct()).resolves.toMatchObject({
      completed: true,
      recap: { status: 'failed' },
      action: { automaticAdvanceDelayMs: null },
    });
    expect(summary.requests).toHaveLength(1);
  });

  it('pauses after one provider failure instead of treating transport as a story repair', async () => {
    const ai = new NetworkUnavailableCampaignWorldAi();
    const controller = controllerWith(
      new DeterministicEvidencePort(),
      new DeterministicSummaryPort(),
      ai,
    );
    await controller.startNew(stableId.saveSlot('slot.controller.network-failure'));
    await controller.openAct();

    const interaction = await controller.recordPlayerInput('主公，我听候吩咐。');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'Failed to fetch',
    );

    expect(ai.failedRequests).toHaveLength(1);
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      interactionStage: 'awaiting_reactions',
    });
  });

  it('does not resend failed scene arbitration as contract repair', async () => {
    const ai = new NetworkUnavailableArbitrationAi();
    const controller = controllerWith(
      new DeterministicEvidencePort(),
      new DeterministicSummaryPort(),
      ai,
    );
    await controller.startNew(stableId.saveSlot('slot.controller.arbitration-network-failure'));
    await controller.openAct();

    const interaction = await controller.recordPlayerInput('我先问清眼前之事。');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'Failed to fetch',
    );

    expect(ai.failedRequestCount).toBe(1);
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
      interactionStage: 'awaiting_arbitration',
    });
  });

  it('does not resend a failed evidence request as semantic repair', async () => {
    const evidence = new NetworkUnavailableEvidencePort();
    const controller = controllerWith(evidence);
    await controller.startNew(stableId.saveSlot('slot.controller.evidence-network-failure'));
    await controller.openAct();

    const interaction = await controller.recordPlayerInput('我先核验旗号，再留下可复查标记。');
    await expect(controller.runInteraction(interaction.arbitrationRequest)).rejects.toThrow(
      'Failed to fetch',
    );

    expect(evidence.failedRequestCount).toBe(1);
    expect(controller.snapshot()).toMatchObject({
      paused: true,
      pauseReason: 'ai_failure',
    });
  });
});

describe('six-act open campaign controller', () => {
  it('prepares one opening request without advancing world time or reopening accepted content', async () => {
    const savePort = new MemoryWorldSavePort();
    const runtime = createCampaignWorldRuntime({ savePort, clock: { nowMs: () => 10_000 } });
    const slotId = stableId.saveSlot('slot.controller.immediate-opening');
    await runtime.startNew(slotId);
    const before = (await savePort.read(slotId))!.state.simulationTimeMs;

    const opening = await runtime.openAct('request.controller.immediate-opening');

    expect(opening.request).not.toBeNull();
    expect((await savePort.read(slotId))!.state.simulationTimeMs).toBe(before);
    await runtime.commitEvolution(
      opening.request!,
      acceptingResponse(opening.request!, opening.request!.allowedActions[0]!),
    );
    expect((await runtime.openAct('request.controller.duplicate-opening')).request).toBeNull();
  });

  it('contains no route choices and keeps all six recaps plus the final biography', async () => {
    const summaryPort = new DeterministicSummaryPort();
    const controller = controllerWith(new DeterministicEvidencePort(), summaryPort);
    let view = await controller.startNew(stableId.saveSlot('slot.controller.open-campaign'));
    expectOpeningCampaign(view);
    const opening = await controller.openAct();
    expect(opening.evolved).toBe(true);
    view = opening.view;

    for (let ordinal = 1; ordinal <= 6; ordinal += 1) {
      expect('choices' in view).toBe(false);
      view = await advanceCurrentAct(controller);
      expectSettledAct(view);
      if (ordinal < 6) view = await enterAndExpectNextAct(controller, view, ordinal);
    }

    view = await controller.generateBiography();
    expect(view.actRecaps).toHaveLength(6);
    expect(view.biography.status).toBe('ready');
    expect(view.biography.text).toHaveLength(800);
    expect(summaryPort.requests).toHaveLength(7);
  }, 20_000);

  it('assesses a free player action without matching it to a hidden route', async () => {
    const controller = controllerWith();
    await controller.startNew(stableId.saveSlot('slot.controller.free-action'));
    const interaction =
      await controller.recordPlayerInput('我先核验旗号，再沿退路留下可复查标记。');
    const view = await controller.runInteraction(interaction.arbitrationRequest);

    expect(view.metrics.find((item) => item.metricId === 'insight')?.value).toBe(55);
    expect(view.action.pendingEvidenceInteractionId).toBeNull();
    expect(view.action.latestFeedback).toContain('可靠核验');
    expect(JSON.stringify(view)).not.toContain('choiceId');
    expect(JSON.stringify(view)).not.toContain('routeId');
  });

  it('records an explicit no-effect result without inventing a metric change', async () => {
    const controller = controllerWith(new DeterministicEvidencePort('no_effect'));
    await controller.startNew(stableId.saveSlot('slot.controller.no-effect'));
    const interaction = await controller.recordPlayerInput('我看看。');
    const view = await controller.runInteraction(interaction.arbitrationRequest);

    expect(view.metrics.map((item) => item.value)).toEqual([50, 50, 50, 50]);
    expect(view.recentMetricEvidence).toEqual([]);
    expect(view.action.latestFeedback).toContain('没有形成可复查');
  });
});

describe('campaign player-owned wait', () => {
  it('turns an unanswered duty prompt into a visible beat and resumes world evolution', async () => {
    const ai = new DutyWaitingWorldAi();
    const controller = controllerWith(
      new DeterministicEvidencePort('no_effect'),
      new DeterministicSummaryPort(),
      ai,
    );
    await controller.startNew(stableId.saveSlot('slot.controller.player-silence'));

    const waiting = (await controller.openAct()).view;
    expect(waiting.action).toMatchObject({
      awaitingPlayerResponse: true,
      automaticAdvanceDelayMs: 25_000,
    });
    const before = {
      revision: waiting.revision,
      metrics: waiting.metrics,
      eventCount: waiting.events.length,
      aiRequests: ai.requests.length,
    };

    const elapsed = await controller.tick(25_000);
    expect(elapsed.evolved).toBe(true);
    expect(elapsed.view.revision).toBeGreaterThan(before.revision);
    expect(elapsed.view.metrics).toEqual(before.metrics);
    expect(elapsed.view.events.length).toBeGreaterThan(before.eventCount);
    expect(elapsed.view.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: 'environment',
          beats: [expect.objectContaining({ text: expect.stringContaining('没有回应') })],
        }),
      ]),
    );
    expect(elapsed.view.action.awaitingPlayerResponse).toBe(false);
    expect(ai.requests.length).toBeGreaterThan(before.aiRequests);

    const reply = await controller.recordPlayerInput('我现在明确回答，并承担这项职责。');
    const continued = await controller.runInteraction(reply.arbitrationRequest);
    expect(continued.action.awaitingPlayerResponse).toBe(false);
  });
});

describe('campaign workbench page continuity', () => {
  it('keeps the interaction on the same workbench page when only the scene develops', async () => {
    const controller = controllerWith();
    let view = await controller.startNew(stableId.saveSlot('slot.controller.same-workbench'));

    for (let step = 0; step < 30; step += 1) {
      const previous = view;
      if (
        ['awaiting_player', 'repair_available'].includes(view.action.phase) &&
        view.action.automaticAdvanceDelayMs === null
      ) {
        const interaction = await controller.recordPlayerInput('我介入当前现场并完成职责。');
        view = await controller.runInteraction(interaction.arbitrationRequest);
      } else {
        view = (await controller.tick(25_000)).view;
      }
      const previousMedia = previous.bookPages.filter((page) => page.kind === 'media');
      const currentMedia = view.bookPages.filter((page) => page.kind === 'media');
      if (previous.sceneId === view.sceneId || previousMedia.length !== currentMedia.length)
        continue;

      const previousWorkbench = previous.bookPages.filter(isScenePage).at(-1);
      const currentWorkbench = view.bookPages.filter(isScenePage).find((page) => page.interactive);
      expect(currentWorkbench?.pageId).toBe(previousWorkbench?.pageId);
      expect(currentWorkbench?.eventIds).toEqual(
        expect.arrayContaining([...(previousWorkbench?.eventIds ?? [])]),
      );
      return;
    }
    throw new Error('Campaign did not reach a same-layout scene transition');
  });
});
