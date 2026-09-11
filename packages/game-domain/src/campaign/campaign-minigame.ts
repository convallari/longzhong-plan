import {
  campaignMiniGameScenarioFor,
  type CampaignMiniGameScenarioDefinition,
} from '@longzhong/chapter-content';
import {
  MINIGAME_CONTRACT_VERSION,
  parseStableId,
  parseMiniGameResult,
  parseWorldState,
  stableId,
  type CampaignMetricDelta,
  type CampaignMiniGameRun,
  type MiniGameResult,
  type WorldEvent,
  type WorldState,
} from '@longzhong/contracts';

import { applyCampaignMetricChanges } from './campaign-metrics';
import { SIX_ACT_WORLD_ADAPTERS } from './act-world-adapter';

export interface IssueCampaignMiniGameInput {
  readonly runId: string;
  readonly scenarioId: string;
  readonly difficultyPresetId: string;
  readonly seed: string;
}

export interface CampaignMiniGameSettlement {
  readonly runId: string;
  readonly scenarioId: string;
  readonly outcome: MiniGameResult['outcome'];
  readonly metricId: CampaignMiniGameScenarioDefinition['primaryMetricId'];
  readonly delta: CampaignMetricDelta | null;
  readonly factIds: readonly string[];
  readonly eventId: string;
}

export interface CampaignMiniGameResultCommit {
  readonly state: WorldState;
  readonly settlement: CampaignMiniGameSettlement;
}

function scenarioDefinition(scenarioIdInput: string): CampaignMiniGameScenarioDefinition {
  const scenarioId = parseStableId<string>(scenarioIdInput, 'Mini-game scenarioId');
  const scenario = campaignMiniGameScenarioFor(scenarioId);
  if (scenario === null) throw new RangeError(`Unknown mini-game scenario: ${scenarioId}`);
  return scenario;
}

function scenarioFor(
  state: WorldState,
  scenarioIdInput: string,
  requireActiveHook = false,
): CampaignMiniGameScenarioDefinition {
  const scenario = scenarioDefinition(scenarioIdInput);
  if (scenario.actId !== state.actId) {
    throw new TypeError('Mini-game scenario does not belong to the current act');
  }
  if (requireActiveHook) {
    const hook = SIX_ACT_WORLD_ADAPTERS.get(state.actId).currentHook(state);
    if (hook?.hookId !== scenario.hookId || hook.miniGameScenarioId !== scenario.scenarioId) {
      throw new TypeError('Mini-game scenario is not the active scene opportunity');
    }
  }
  return scenario;
}

function outcomeForScore(
  score: number,
  scenario: CampaignMiniGameScenarioDefinition,
): MiniGameResult['outcome'] {
  const matches = (range: readonly [number, number]) => score >= range[0] && score <= range[1];
  if (matches(scenario.outcomeBands.excellent)) return 'excellent';
  if (matches(scenario.outcomeBands.success)) return 'success';
  if (matches(scenario.outcomeBands.partial)) return 'partial';
  if (matches(scenario.outcomeBands.failed)) return 'failed';
  throw new RangeError('Mini-game score does not belong to a configured outcome band');
}

function validateStats(result: MiniGameResult, scenario: CampaignMiniGameScenarioDefinition): void {
  const allowedTags = new Set(scenario.allowedTags);
  for (const tag of result.tags) {
    if (!allowedTags.has(tag)) throw new TypeError(`Mini-game tag is not allowed: ${tag}`);
  }
  for (const [key, value] of Object.entries(result.stats)) {
    const rule = scenario.allowedStats[key];
    if (rule === undefined) throw new TypeError(`Mini-game stat is not allowed: ${key}`);
    if (rule.kind === 'boolean' && typeof value !== 'boolean') {
      throw new TypeError(`Mini-game stat ${key} must be boolean`);
    }
    if (rule.kind === 'string' && typeof value !== 'string') {
      throw new TypeError(`Mini-game stat ${key} must be string`);
    }
    if (rule.kind === 'integer' && (!Number.isInteger(value) || typeof value !== 'number')) {
      throw new TypeError(`Mini-game stat ${key} must be an integer`);
    }
    if (rule.kind === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) {
      throw new TypeError(`Mini-game stat ${key} must be a finite number`);
    }
    if (typeof value === 'number') {
      if (rule.min !== undefined && value < rule.min) {
        throw new RangeError(`Mini-game stat ${key} is below its minimum`);
      }
      if (rule.max !== undefined && value > rule.max) {
        throw new RangeError(`Mini-game stat ${key} is above its maximum`);
      }
    }
  }
}

function validateResult(
  resultInput: unknown,
  run: CampaignMiniGameRun,
  scenario: CampaignMiniGameScenarioDefinition,
): MiniGameResult {
  const result = parseMiniGameResult(resultInput);
  if (result.runId !== run.runId) throw new TypeError('Mini-game result runId does not match');
  if (result.minigameId !== run.minigameId) {
    throw new TypeError('Mini-game result minigameId does not match');
  }
  if (outcomeForScore(result.score, scenario) !== result.outcome) {
    throw new TypeError('Mini-game result outcome does not match its score band');
  }
  validateStats(result, scenario);
  return result;
}

function sameMiniGameResult(left: MiniGameResult | null, right: MiniGameResult): boolean {
  if (left === null) return false;
  if (
    left.contractVersion !== right.contractVersion ||
    left.runId !== right.runId ||
    left.minigameId !== right.minigameId ||
    left.outcome !== right.outcome ||
    left.score !== right.score ||
    left.completedAtMs !== right.completedAtMs ||
    left.tags.length !== right.tags.length
  ) {
    return false;
  }
  if (left.tags.some((tag, index) => tag !== right.tags[index])) return false;
  const leftStats = Object.entries(left.stats).sort(([a], [b]) => a.localeCompare(b));
  const rightStats = Object.entries(right.stats).sort(([a], [b]) => a.localeCompare(b));
  return (
    leftStats.length === rightStats.length &&
    leftStats.every(
      ([key, value], index) => key === rightStats[index]![0] && value === rightStats[index]![1],
    )
  );
}

function issueEvent(state: WorldState, scenario: CampaignMiniGameScenarioDefinition): WorldEvent {
  const revision = state.revision + 1;
  const audienceCharacterIds = state.characterStates
    .filter(
      (character) => character.present && character.locationId === state.playerState.locationId,
    )
    .map((character) => character.characterId);
  return {
    eventId: stableId.domainEvent(`event.world.${revision}`),
    revision,
    occurredAtMs: state.simulationTimeMs,
    kind: 'player_action',
    visibility: 'character_experience',
    actorId: 'player',
    audienceCharacterIds,
    actionTag: `world-action.minigame.issue.${scenario.scenarioId}`,
    beats: [{ kind: 'player_input', phase: 'current_scene', text: '亲卫接受当前局部战局委托。' }],
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'player_input',
  };
}

function completionText(outcome: MiniGameResult['outcome']): string {
  switch (outcome) {
    case 'excellent':
      return '局部战局处理得当，队伍按计划完成了这段职责。';
    case 'success':
      return '局部战局完成，现场仍保有继续行动的余地。';
    case 'partial':
      return '局部战局虽然完成，但现场留下了需要补救的缺口。';
    case 'failed':
      return '局部战局失手，已发生的损失和后续补救都将据实保留。';
  }
}

function outcomeLabel(outcome: MiniGameResult['outcome']): string {
  switch (outcome) {
    case 'excellent':
      return '大捷';
    case 'success':
      return '得胜';
    case 'partial':
      return '虽胜有损';
    case 'failed':
      return '失利';
  }
}

function completionEvent(
  state: WorldState,
  scenario: CampaignMiniGameScenarioDefinition,
  result: MiniGameResult,
): WorldEvent {
  const revision = state.revision + 1;
  return {
    eventId: stableId.domainEvent(`event.world.${revision}`),
    revision,
    occurredAtMs: state.simulationTimeMs,
    kind: 'environment',
    visibility: 'character_experience',
    actorId: 'environment',
    audienceCharacterIds: [],
    actionTag: `world-action.minigame.complete.${scenario.scenarioId}`,
    beats: [
      {
        kind: 'system',
        phase: 'action_result',
        text: completionText(result.outcome),
      },
    ],
    sceneContext: {
      actId: state.actId,
      sceneId: state.sceneId,
      locationId: state.playerState.locationId,
    },
    destinationLocationId: null,
    establishedCharacterIds: [],
    interactionId: null,
    rootEventId: null,
    turnRole: 'autonomous',
  };
}

function factIdForTag(scenario: CampaignMiniGameScenarioDefinition, tag: string): string {
  return `fact.minigame.${scenario.scenarioId}.${tag}`;
}

function factEffects(
  scenario: CampaignMiniGameScenarioDefinition,
  result: MiniGameResult,
): Readonly<Record<string, true>> {
  return Object.fromEntries(result.tags.map((tag) => [factIdForTag(scenario, tag), true]));
}

export function issueCampaignMiniGame(
  state: WorldState,
  input: IssueCampaignMiniGameInput,
): { readonly state: WorldState; readonly run: CampaignMiniGameRun } {
  if (state.paused) throw new Error('The world is paused');
  if (state.activeInteraction !== null) {
    throw new Error('Mini-game cannot start while a world interaction is incomplete');
  }
  const scenario = scenarioFor(state, input.scenarioId, true);
  const difficultyPresetId = parseStableId<string>(
    input.difficultyPresetId,
    'Mini-game difficultyPresetId',
  );
  if (difficultyPresetId !== scenario.difficultyPresetId) {
    throw new TypeError('Mini-game difficulty preset is not allowed for this scenario');
  }
  const runId = stableId.run(input.runId);
  const minigameId = stableId.minigame(scenario.minigameId);
  const scenarioId = stableId.scene(scenario.scenarioId);
  if (state.campaign.miniGameRuns.some((run) => run.runId === runId)) {
    throw new TypeError('Mini-game runId has already been used');
  }
  const existing = state.campaign.miniGameRuns.find(
    (run) =>
      run.scenarioId === scenarioId &&
      run.status !== 'cancelled' &&
      run.status !== 'technical_failed',
  );
  if (existing !== undefined)
    throw new TypeError('Mini-game scenario already has an active result');
  const event = issueEvent(state, scenario);
  const run: CampaignMiniGameRun = {
    runId,
    minigameId,
    scenarioId,
    difficultyPresetId,
    sourceEventId: event.eventId,
    opportunityId: parseStableId<string>(scenario.hookId, 'Mini-game opportunityId'),
    seed: input.seed,
    contractVersion: MINIGAME_CONTRACT_VERSION,
    settlementVersion: scenario.settlementVersion,
    worldRevisionAtStart: event.revision,
    status: 'issued',
    result: null,
    settlementEventId: null,
  };
  const next = parseWorldState({
    ...state,
    revision: event.revision,
    eventLog: [...state.eventLog, event],
    campaign: {
      ...state.campaign,
      miniGameRuns: [...state.campaign.miniGameRuns, run],
    },
  });
  return { state: next, run };
}

export function completeCampaignMiniGame(
  state: WorldState,
  resultInput: unknown,
): CampaignMiniGameResultCommit {
  const parsed = parseMiniGameResult(resultInput);
  const run = state.campaign.miniGameRuns.find((candidate) => candidate.runId === parsed.runId);
  if (run === undefined) throw new TypeError('Mini-game result references an unknown run');
  const scenario = scenarioDefinition(run.scenarioId);
  if (run.status === 'consumed') {
    if (!sameMiniGameResult(run.result, parsed)) {
      throw new TypeError('Mini-game result replay conflicts with the committed result');
    }
    return {
      state,
      settlement: {
        runId: run.runId,
        scenarioId: run.scenarioId,
        outcome: parsed.outcome,
        metricId: scenario.primaryMetricId,
        delta: scenario.outcomeDeltas[parsed.outcome],
        factIds: parsed.tags.map((tag) => factIdForTag(scenario, tag)),
        eventId: run.settlementEventId!,
      },
    };
  }
  if (run.status !== 'issued') throw new TypeError('Mini-game run is not awaiting a result');
  scenarioFor(state, run.scenarioId, true);
  if (state.revision !== run.worldRevisionAtStart) {
    throw new TypeError('Mini-game result belongs to an outdated world revision');
  }
  const result = validateResult(parsed, run, scenario);
  const event = completionEvent(state, scenario, result);
  const withEvent = parseWorldState({
    ...state,
    revision: event.revision,
    eventLog: [...state.eventLog, event],
    facts: {
      ...state.facts,
      ...factEffects(scenario, result),
    },
    campaign: {
      ...state.campaign,
      miniGameRuns: state.campaign.miniGameRuns.map((candidate) =>
        candidate.runId === run.runId
          ? {
              ...candidate,
              status: 'consumed' as const,
              result,
              settlementEventId: event.eventId,
            }
          : candidate,
      ),
    },
  });
  const delta = scenario.primaryMetricId === null ? null : scenario.outcomeDeltas[result.outcome];
  const withMetrics =
    scenario.primaryMetricId === null || delta === null
      ? withEvent
      : applyCampaignMetricChanges(withEvent, event.eventId, [
          {
            evidenceId: `metric-evidence.minigame.${run.runId}`,
            metricId: scenario.primaryMetricId,
            delta,
            reason: `小游戏战果：${outcomeLabel(result.outcome)}`,
          },
        ]);
  return {
    state: withMetrics,
    settlement: {
      runId: run.runId,
      scenarioId: run.scenarioId,
      outcome: result.outcome,
      metricId: scenario.primaryMetricId,
      delta,
      factIds: result.tags.map((tag) => factIdForTag(scenario, tag)),
      eventId: event.eventId,
    },
  };
}

/**
 * Abandoning an active run is a player choice, not a technical failure. It uses the
 * same deterministic failed-result settlement as a score of zero, so the penalty is
 * persisted and the main world can continue without inventing a host result.
 */
export function abandonCampaignMiniGame(
  state: WorldState,
  runIdInput: string,
): CampaignMiniGameResultCommit {
  const runId = stableId.run(runIdInput);
  const run = state.campaign.miniGameRuns.find((candidate) => candidate.runId === runId);
  if (run === undefined) throw new TypeError('Mini-game run is unknown');
  if (run.status !== 'issued') throw new TypeError('Only an issued mini-game can be abandoned');
  return completeCampaignMiniGame(state, {
    contractVersion: MINIGAME_CONTRACT_VERSION,
    runId: run.runId,
    minigameId: run.minigameId,
    outcome: 'failed',
    score: 0,
    tags: [],
    completedAtMs: state.simulationTimeMs,
    stats: {},
  });
}

export function markCampaignMiniGameRunFailed(
  state: WorldState,
  runIdInput: string,
  status: 'cancelled' | 'technical_failed',
): WorldState {
  const runId = stableId.run(runIdInput);
  const run = state.campaign.miniGameRuns.find((candidate) => candidate.runId === runId);
  if (run === undefined) throw new TypeError('Mini-game run is unknown');
  if (run.status === status) return state;
  if (run.status !== 'issued') throw new TypeError('Only an issued mini-game can be stopped');
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      miniGameRuns: state.campaign.miniGameRuns.map((candidate) =>
        candidate.runId === runId ? { ...candidate, status, result: null } : candidate,
      ),
    },
  });
}

/** A persisted issued run has lost its iframe owner after reload; make it safely retryable. */
export function recoverInterruptedCampaignMiniGames(state: WorldState): WorldState {
  if (!state.campaign.miniGameRuns.some((run) => run.status === 'issued')) return state;
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      miniGameRuns: state.campaign.miniGameRuns.map((run) =>
        run.status === 'issued' ? { ...run, status: 'technical_failed' as const } : run,
      ),
    },
  });
}
