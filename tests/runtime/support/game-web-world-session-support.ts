import { createGameWebConfig } from '../../../apps/game-web/src/config';
import { Act3WorldController } from '../../../apps/game-web/src/act3-world-controller';
import type { LocalStorageLegacySavePort } from '../../../apps/game-web/src/storage/local-storage-legacy-save-port';
import { Act3WorldSessionModel } from '../../../apps/game-web/src/use-act3-world-session';
import {
  BrowserCampaignAudioPort,
  CampaignAudioSettingsStore,
} from '../../../apps/game-web/src/audio';
import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  stableId,
  type AiSceneArbitrationRequest,
  type AiSceneArbitrationResponse,
  type AiWorldAllowedAction,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
} from '../../../packages/contracts/src/index';
import { CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG } from '../../../packages/game-domain/src/index';
import { MemoryWorldSavePort } from '../../../packages/game-runtime/src/index';

const DESTINATION_TEXT: Readonly<Record<string, string>> = {
  'location.act3.longzhong-road': '隆中山道',
  'location.act3.longzhong-foothill': '卧龙岗下',
  'location.act3.cottage-exterior': '草庐外',
  'location.act3.longzhong-village': '隆中村舍',
  'location.act3.return-road': '归途',
};

function testWindow(automaticTimers: boolean): Window {
  if (!automaticTimers) {
    return {
      setTimeout: () => 1,
      clearTimeout: () => undefined,
      setInterval: globalThis.setInterval,
      clearInterval: globalThis.clearInterval,
    } as unknown as Window;
  }
  return {
    setTimeout: globalThis.setTimeout,
    clearTimeout: globalThis.clearTimeout,
    setInterval: globalThis.setInterval,
    clearInterval: globalThis.clearInterval,
  } as unknown as Window;
}

function acceptingScene(
  request: AiWorldEvolutionRequest,
  action: AiWorldAllowedAction,
  destination: string | null,
  resolutionKind: AiWorldEvolutionResponse['resolution']['kind'],
  progressionText: string | null,
) {
  const requestsPlayer = action.actionTag === CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG;
  const speakerIds =
    (request.requiredSceneSpeakerIds?.length ?? 0) > 0
      ? request.requiredSceneSpeakerIds!
      : action.presentation === 'dialogue'
        ? [request.actor.characterId]
        : [];
  const playerActionResult = resolutionKind === 'player_action_result';
  const phase: 'action_result' | 'current_scene' =
    resolutionKind === 'scene_response' ? 'current_scene' : 'action_result';
  const dialogues = speakerIds.map((speakerId) => ({
    kind: 'dialogue' as const,
    phase,
    speakerId,
    addressedCharacterIds:
      speakerId === request.actor.characterId
        ? requestsPlayer
          ? (['player'] as const)
          : (action.requiredFollowupCharacterIds ?? [])
        : [],
    text:
      speakerId === request.actor.characterId
        ? playerActionResult
          ? '我看见了你的行动结果，会据此继续判断。'
          : requestsPlayer
            ? '亲卫，你如何看眼前这场冲突？'
            : request.playerInput === undefined
              ? (progressionText ?? '我会继续处理眼前现场。')
              : `我听见了：${request.playerInput}`
        : '我也在场，先把自己的判断说清。',
  }));
  const actionBeat =
    action.presentation === 'dialogue'
      ? []
      : [
          {
            kind: 'stage_direction' as const,
            phase,
            depictedCharacterIds: playerActionResult
              ? (['player'] as const)
              : [request.actor.characterId],
            text: playerActionResult
              ? '你依照刚才的行动意图开始与眼前环境互动，并得到当前条件允许的直接反馈。'
              : request.playerInput === undefined
                ? destination === null
                  ? (progressionText ?? '人物继续观察眼前现场。')
                  : `人物带队前往${DESTINATION_TEXT[destination] ?? destination}。`
                : '人物听见了亲卫的表达。',
          },
        ];
  return { speakerIds, beats: [...actionBeat, ...dialogues] };
}

function acceptingConclusion(
  resolutionKind: AiWorldEvolutionResponse['resolution']['kind'],
  destination: string | null,
  requestsPlayer: boolean,
  actorId: AiWorldEvolutionRequest['actor']['characterId'],
) {
  if (requestsPlayer) return [];
  return [
    {
      kind: 'stage_direction' as const,
      phase:
        resolutionKind === 'scene_response'
          ? ('current_scene' as const)
          : ('action_result' as const),
      depictedCharacterIds: [actorId],
      text:
        destination === null
          ? '人物只依据自己知道的事作出可观察回应。'
          : '这次行动在抵达后形成了可见结果。',
    },
  ];
}

export function acceptingResponse(
  request: AiWorldEvolutionRequest,
  action: AiWorldAllowedAction,
): AiWorldEvolutionResponse {
  const requestsPlayer = action.actionTag === CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG;
  const establishedCharacterIds = action.establishCharacterIds ?? [];
  const responseRequiredFromCharacterIds = action.requiredFollowupCharacterIds ?? [];
  const destination = action.allowedLocationIds[0] ?? null;
  const progressionLabel = ['草庐外', '归途'].find((label) => action.description.includes(label));
  const progressionText =
    progressionLabel === '草庐外'
      ? '人物略过寻常路程，已经抵达草庐外。'
      : progressionLabel === '归途'
        ? '人物离开草庐，已经踏上归途。'
        : null;
  const resolutionKind =
    action.kind === 'player_action_result'
      ? ('player_action_result' as const)
      : action.kind === 'speak' && action.completion === 'open'
        ? ('scene_response' as const)
        : ('world_action_result' as const);
  const scene = acceptingScene(request, action, destination, resolutionKind, progressionText);
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    resolution: { kind: resolutionKind, status: 'success' },
    beats: [
      ...scene.beats,
      ...acceptingConclusion(
        resolutionKind,
        destination,
        requestsPlayer,
        request.actor.characterId,
      ),
    ],
    establishedCharacterIds,
    responseRequiredFromCharacterIds,
    playerResponseExpectation: requestsPlayer ? 'requested' : 'none',
    interactionObligationKind: action.interactionObligationKind ?? null,
    interactionObligationResolution:
      request.interaction?.obligationId === null || request.interaction?.obligationId === undefined
        ? null
        : 'answered',
    timeAdvanceMs: 2_000,
    evidence:
      request.playerInput === undefined
        ? []
        : [{ kind: 'considered_expression', summary: '玩家主动表达了当前判断' }],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    supportingActorUpdates: (request.supportingActors ?? [])
      .filter((supporting) => scene.speakerIds.includes(supporting.actor.characterId))
      .map((supporting) => ({
        actorId: supporting.actor.characterId,
        interactionObligationResolution:
          supporting.interaction?.obligationId == null ? null : ('answered' as const),
        evidence: [],
        beliefUpdates: [],
        knowledgeUpdates: [],
        intentionUpdates: [],
        commitmentUpdates: [],
        matterUpdates: [],
        relationshipAttitudeUpdate: null,
        emotionalState: supporting.actor.emotionalState,
      })),
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: destination,
    nextDecisionInMs: 25_000,
  };
}

export class AcceptingWorldAi implements WorldAiPort {
  readonly requests: AiWorldEvolutionRequest[] = [];

  arbitrateScene(request: AiSceneArbitrationRequest): Promise<AiSceneArbitrationResponse> {
    const candidate =
      request.candidates.find((item) => item.explicitlyAddressed) ??
      request.candidates.find((item) => item.sceneLead) ??
      request.candidates[0]!;
    return Promise.resolve({
      contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
      requestId: request.requestId,
      basedOnRevision: request.worldRevision,
      speechAct: request.triggerEvent.kind === 'player_action' ? 'action' : 'statement',
      responseNeed: 'optional',
      sceneContinuation: 'may',
      continuationEventId: null,
      silenceReason: null,
      turns: [{ actorId: candidate.characterId, role: 'primary', reason: 'authority_duty' }],
    });
  }

  evolveWorld(request: AiWorldEvolutionRequest): Promise<AiWorldEvolutionResponse> {
    this.requests.push(request);
    const action =
      request.allowedActions.find(
        (candidate) => candidate.actionTag === 'world-action.act3.respond-to-player',
      ) ??
      (request.playerInput === undefined
        ? request.allowedActions.find((candidate) =>
            [
              'world-action.campaign.resolve-active-hook',
              'world-action.campaign.advance-current-attractor',
            ].includes(candidate.actionTag),
          )
        : undefined) ??
      (request.visibleEvents.length > 0
        ? request.allowedActions.find((candidate) => candidate.kind === 'move')
        : undefined) ??
      request.allowedActions[0]!;
    return Promise.resolve(acceptingResponse(request, action));
  }
}

export function testSession(
  worldAi: WorldAiPort = new AcceptingWorldAi(),
  liveAi = true,
  worldSavePort = new MemoryWorldSavePort(),
  presentationPause: (durationMs: number) => Promise<void> = async () => undefined,
  automaticTimers = false,
) {
  let commandSequence = 0;
  let requestSequence = 0;
  const audioStorage = new Map<string, string>();
  const audioSettingsStore = new CampaignAudioSettingsStore({
    getItem: (key) => audioStorage.get(key) ?? null,
    setItem: (key, value) => {
      audioStorage.set(key, value);
    },
  });
  const audioPort = new BrowserCampaignAudioPort({
    settings: () => audioSettingsStore.read(),
    resumeAudio: async () => undefined,
    createElement: () => ({
      volume: 0,
      loop: false,
      currentTime: 0,
      play: async () => undefined,
      pause: () => undefined,
    }),
  });
  const resources = {
    config: createGameWebConfig('preview', liveAi ? 'https://gateway.example.invalid' : null),
    worldController: new Act3WorldController(
      worldSavePort,
      { nowMs: () => 100 + commandSequence },
      () => stableId.command(`command.world-session.${++commandSequence}`),
      () => stableId.request(`request.world-session.${++requestSequence}`),
      worldAi,
    ),
    legacySavePort: {
      listSlots: async () => [],
      delete: async () => undefined,
    } as unknown as LocalStorageLegacySavePort,
    narrativeSummaryPort: {
      summarize: async () => {
        throw new Error('Narrative summary test double is not configured');
      },
    },
    audioPort,
    audioSettingsStore,
    close: async () => undefined,
  };
  const session = new Act3WorldSessionModel(
    testWindow(automaticTimers),
    async () => ({
      status: 'ready',
      resources,
    }),
    presentationPause,
  );
  return { session, worldSavePort };
}
