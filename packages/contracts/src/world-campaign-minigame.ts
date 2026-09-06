import { stableId, parseStableId } from './ids';
import { parseMiniGameResult } from './minigame';
import {
  assertExactKeys,
  readArray,
  readEnum,
  readInteger,
  readObject,
  readString,
} from './validation';
import type { WorldEvent } from './world';
import {
  CAMPAIGN_MINIGAME_RUN_STATUSES,
  type CampaignMiniGameRun,
  type WorldCampaignState,
} from './world-campaign';

function sourceId(value: unknown, context: string): string {
  return parseStableId<string>(value, context);
}

export function parseCampaignMiniGameRuns(value: unknown): readonly CampaignMiniGameRun[] {
  const context = 'WorldState.campaign.miniGameRuns';
  const entries = readArray(value, context, { maxLength: 1_000 }).map(
    (item, index): CampaignMiniGameRun => {
      const entryContext = `${context}[${index}]`;
      const object = readObject(item, entryContext);
      assertExactKeys(
        object,
        [
          'runId',
          'minigameId',
          'scenarioId',
          'difficultyPresetId',
          'sourceEventId',
          'opportunityId',
          'seed',
          'contractVersion',
          'settlementVersion',
          'worldRevisionAtStart',
          'status',
          'result',
          'settlementEventId',
        ],
        entryContext,
      );
      const status = readEnum(
        object.status,
        CAMPAIGN_MINIGAME_RUN_STATUSES,
        `${entryContext}.status`,
      );
      const result = object.result === null ? null : parseMiniGameResult(object.result);
      const settlementEventId =
        object.settlementEventId === null ? null : stableId.domainEvent(object.settlementEventId);
      if (status === 'consumed' && (result === null || settlementEventId === null)) {
        throw new TypeError(`${entryContext} consumed runs require a result and settlement event`);
      }
      if (status !== 'consumed' && (result !== null || settlementEventId !== null)) {
        throw new TypeError(`${entryContext} unconsumed runs cannot contain settlement data`);
      }
      return {
        runId: stableId.run(object.runId),
        minigameId: stableId.minigame(object.minigameId),
        scenarioId: sourceId(object.scenarioId, `${entryContext}.scenarioId`),
        difficultyPresetId: sourceId(
          object.difficultyPresetId,
          `${entryContext}.difficultyPresetId`,
        ),
        sourceEventId: stableId.domainEvent(object.sourceEventId),
        opportunityId: sourceId(object.opportunityId, `${entryContext}.opportunityId`),
        seed: readString(object.seed, `${entryContext}.seed`, { maxLength: 160 }),
        contractVersion: readInteger(object.contractVersion, `${entryContext}.contractVersion`, {
          min: 1,
          max: 100,
        }),
        settlementVersion: readInteger(
          object.settlementVersion,
          `${entryContext}.settlementVersion`,
          { min: 1, max: 100 },
        ),
        worldRevisionAtStart: readInteger(
          object.worldRevisionAtStart,
          `${entryContext}.worldRevisionAtStart`,
          { min: 0 },
        ),
        status,
        result,
        settlementEventId,
      };
    },
  );
  const runIds = entries.map((entry) => entry.runId);
  if (new Set(runIds).size !== runIds.length) {
    throw new TypeError(`${context} runId must be unique`);
  }
  return entries;
}

export function validateCampaignMiniGameReferences(
  campaign: WorldCampaignState,
  events: readonly WorldEvent[],
): void {
  const byEvent = new Map(events.map((event) => [event.eventId, event]));
  const runIds = new Set<string>();
  for (const run of campaign.miniGameRuns) {
    if (runIds.has(run.runId)) throw new TypeError('WorldState mini-game runs repeat a runId');
    runIds.add(run.runId);
    if (byEvent.get(run.sourceEventId) === undefined) {
      throw new TypeError('WorldState mini-game run references an unknown source event');
    }
    if (run.result !== null) {
      if (run.result.runId !== run.runId || run.result.minigameId !== run.minigameId) {
        throw new TypeError('WorldState mini-game run result does not match its run');
      }
    }
    if (run.settlementEventId !== null && byEvent.get(run.settlementEventId) === undefined) {
      throw new TypeError('WorldState mini-game run references an unknown settlement event');
    }
  }
}
