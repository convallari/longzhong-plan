import {
  parseWorldState,
  stableId,
  type AiWorldEvolutionResponse,
  type CharacterId,
  type WorldState,
} from '@longzhong/contracts';

import { recordPlayerWorldInput } from '../world/world-state-control';
import { currentCampaignOpportunity, nextCampaignMilestone } from './campaign-ai';
import { applyCampaignMetricChanges } from './campaign-metrics';

export const CAMPAIGN_AUTONOMOUS_DELAY_MS = 45_000;
export const CAMPAIGN_PLAYER_RESPONSE_DELAY_MS = 90_000;

function clearPlayerWait(state: WorldState, resetSilenceCount: boolean): WorldState {
  if (
    state.campaign.pendingPlayerResponse === null &&
    (!resetSilenceCount || state.campaign.playerSilenceCount === 0)
  ) {
    return state;
  }
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      pendingPlayerResponse: null,
      ...(resetSilenceCount ? { playerSilenceCount: 0 } : {}),
    },
  });
}

export function recordCampaignPlayerInput(
  state: WorldState,
  commandId: string,
  playerText: string,
): WorldState {
  return clearPlayerWait(recordPlayerWorldInput(state, commandId, playerText), true);
}

export function clearCampaignPlayerWaitAfterInput(state: WorldState): WorldState {
  return clearPlayerWait(state, true);
}

export function resetCampaignPlayerWaitForSceneChange(
  previous: WorldState,
  next: WorldState,
): WorldState {
  return previous.sceneId === next.sceneId ? next : clearPlayerWait(next, true);
}

export function applyCampaignPlayerResponseExpectation(
  previous: WorldState,
  next: WorldState,
  response: AiWorldEvolutionResponse,
): WorldState {
  const expectation = response.playerResponseExpectation ?? 'none';
  if (expectation === 'none') return next;
  if (previous.sceneId !== next.sceneId || response.progressionAttractorId !== null) {
    throw new TypeError('Campaign cannot wait for the player after leaving the current scene');
  }
  if (previous.campaign.playerSilenceCount > 0) {
    throw new TypeError('Campaign cannot ask the player to wait again after a silence timeout');
  }
  const opportunity = currentCampaignOpportunity(previous);
  if (opportunity === null) {
    throw new TypeError('Campaign player response wait requires a current opportunity');
  }
  const dutyId = expectation === 'duty_required' ? (previous.playerState.dutyIds[0] ?? null) : null;
  if (expectation === 'duty_required' && dutyId === null) {
    throw new TypeError('Campaign duty-required player response has no active duty');
  }
  const source = next.eventLog.at(-1);
  const responseWaitBeat = response.beats.at(-1);
  const sourceWaitBeat = source?.beats.at(-1);
  if (
    source === undefined ||
    responseWaitBeat?.kind !== 'dialogue' ||
    sourceWaitBeat?.kind !== 'dialogue' ||
    sourceWaitBeat.speakerId !== responseWaitBeat.speakerId
  ) {
    throw new TypeError('Campaign player response wait is not bound to the accepted event');
  }
  return parseWorldState({
    ...next,
    campaign: {
      ...next.campaign,
      pendingPlayerResponse: {
        requestedByCharacterId: stableId.character(responseWaitBeat.speakerId),
        sourceEventId: source.eventId,
        expectation,
        opportunityId: opportunity.opportunityId,
        dutyId,
      },
    },
  });
}

export function advanceCampaignWorldClock(state: WorldState, elapsedMs: number): WorldState {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < 0) {
    throw new RangeError('Campaign clock elapsedMs must be a non-negative integer');
  }
  if (state.paused || elapsedMs === 0) return state;
  const simulationTimeMs = state.simulationTimeMs + elapsedMs;
  const current = nextCampaignMilestone(state);
  const elapsedInAct = Math.max(0, simulationTimeMs - state.campaign.actStartedAtMs);
  return parseWorldState({
    ...state,
    simulationTimeMs,
    attractors: state.attractors.map((item) => {
      if (current === null || item.attractorId !== current.attractorId) return item;
      const pressure =
        elapsedInAct <= current.targetTimeMs
          ? 0
          : elapsedInAct >= current.latestTimeMs
            ? 100
            : Math.round(
                ((elapsedInAct - current.targetTimeMs) /
                  (current.latestTimeMs - current.targetTimeMs)) *
                  100,
              );
      return {
        ...item,
        pressure,
        status: pressure === 100 ? ('bridging' as const) : ('pending' as const),
      };
    }),
  });
}

export function recordCampaignPlayerSilence(
  state: WorldState,
  commandIdInput: string,
  elapsedMs: number,
): WorldState {
  if (!Number.isSafeInteger(elapsedMs) || elapsedMs < CAMPAIGN_PLAYER_RESPONSE_DELAY_MS) {
    throw new RangeError('Campaign player silence requires the full response timeout');
  }
  if (state.paused) throw new Error('The world is paused');
  const pending = state.campaign.pendingPlayerResponse;
  if (pending === null) throw new Error('Campaign is not waiting for a player response');
  const commandId = stableId.command(commandIdInput);
  if (state.processedCommandIds.includes(commandId)) return state;
  const revision = state.revision + 1;
  const eventId = stableId.domainEvent(`event.world.${revision}`);
  const occurredAtMs = state.simulationTimeMs + elapsedMs;
  const dutyPenalty =
    pending.expectation === 'duty_required' &&
    !state.campaign.timedOutDutyOpportunityIds.includes(pending.opportunityId);
  let next = parseWorldState({
    ...state,
    revision,
    simulationTimeMs: occurredAtMs,
    processedCommandIds: [...state.processedCommandIds, commandId],
    eventLog: [
      ...state.eventLog,
      {
        eventId,
        revision,
        occurredAtMs,
        kind: 'environment',
        visibility: 'character_experience',
        actorId: 'environment',
        audienceCharacterIds: [],
        actionTag: 'world-action.player.response-timeout',
        beats: [
          {
            kind: 'stage_direction',
            phase: 'current_scene',
            text: '亲卫没有立即回答，短暂的沉默已经成为在场人物都能察觉的事实。',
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
        rootEventId: pending.sourceEventId,
        turnRole: 'autonomous',
      },
    ],
    characterStates: state.characterStates.map((character) =>
      character.present && character.locationId === state.playerState.locationId
        ? { ...character, memoryEventIds: [...new Set([...character.memoryEventIds, eventId])] }
        : character,
    ),
    campaign: {
      ...state.campaign,
      pendingPlayerResponse: null,
      playerSilenceCount: state.campaign.playerSilenceCount + 1,
      timedOutDutyOpportunityIds: dutyPenalty
        ? [...state.campaign.timedOutDutyOpportunityIds, pending.opportunityId]
        : state.campaign.timedOutDutyOpportunityIds,
    },
  });
  if (dutyPenalty) {
    next = applyCampaignMetricChanges(next, eventId, [
      {
        evidenceId: `metric-evidence.${pending.opportunityId}.player-silence`,
        metricId: 'coordination',
        delta: -3,
        reason: '明确职责等待中未及时回应，现场由在场人物接管',
      },
    ]);
  }
  return next;
}

export function nextCampaignSilenceActor(
  state: WorldState,
  requestedByCharacterId: CharacterId,
): CharacterId | null {
  const present = state.characterStates.filter(
    (character) => character.present && character.locationId === state.playerState.locationId,
  );
  const preferredIds = [
    nextCampaignMilestone(state)?.ownerCharacterId,
    currentCampaignOpportunity(state)?.ownerCharacterId,
  ];
  const preferred = preferredIds
    .filter((characterId): characterId is CharacterId => characterId !== undefined)
    .map((characterId) => present.find((character) => character.characterId === characterId))
    .find(
      (character): character is NonNullable<typeof character> =>
        character !== undefined && character.characterId !== requestedByCharacterId,
    );
  return (
    preferred?.characterId ??
    present.find((character) => character.characterId !== requestedByCharacterId)?.characterId ??
    present.find((character) => character.characterId === requestedByCharacterId)?.characterId ??
    null
  );
}
