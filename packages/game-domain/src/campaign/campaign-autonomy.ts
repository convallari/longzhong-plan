import {
  parseWorldState,
  stableId,
  type AiWorldEvolutionResponse,
  type WorldPlayerInputKind,
  type WorldState,
} from '@longzhong/contracts';

import { recordPlayerWorldInput } from '../world/world-state-control';
import { currentCampaignHook, nextCampaignMilestone } from './campaign-ai';

export const CAMPAIGN_AUTONOMOUS_DELAY_MS = 45_000;
export const CAMPAIGN_RESOLVED_HOOK_DELAY_MS = 1;

function clearPlayerWait(state: WorldState): WorldState {
  if (state.campaign.pendingPlayerResponse === null) return state;
  return parseWorldState({
    ...state,
    campaign: {
      ...state.campaign,
      pendingPlayerResponse: null,
    },
  });
}

export function recordCampaignPlayerInput(
  state: WorldState,
  commandId: string,
  playerText: string,
  inputKind: WorldPlayerInputKind = 'player_utterance',
): WorldState {
  return clearPlayerWait(recordPlayerWorldInput(state, commandId, playerText, inputKind));
}

export function clearCampaignPlayerWaitAfterInput(state: WorldState): WorldState {
  return clearPlayerWait(state);
}

export function resetCampaignPlayerWaitForSceneChange(
  previous: WorldState,
  next: WorldState,
): WorldState {
  return previous.sceneId === next.sceneId ? next : clearPlayerWait(next);
}

export function applyCampaignPlayerResponseExpectation(
  previous: WorldState,
  next: WorldState,
  response: AiWorldEvolutionResponse,
): WorldState {
  const expectation = response.playerResponseExpectation ?? 'none';
  if (expectation === 'none') return next;
  if (previous.sceneId !== next.sceneId || next.eventLog.at(-1)?.kind === 'history_anchor') {
    throw new TypeError('Campaign cannot wait for the player after leaving the current scene');
  }
  const hook = currentCampaignHook(previous);
  if (hook === null) {
    throw new TypeError('Campaign player response wait requires a current hook');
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
        opportunityId: hook.hookId,
        dutyId,
        ownership: hook.participation ?? 'ambient',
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
