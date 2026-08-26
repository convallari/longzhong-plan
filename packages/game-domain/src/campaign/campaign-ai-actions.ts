import type { CampaignSceneHookDefinition } from '@longzhong/chapter-content';
import {
  stableId,
  type AiWorldAllowedAction,
  type AiWorldCurrentAttractorContext,
} from '@longzhong/contracts';

export const CAMPAIGN_RESOLVE_HOOK_ACTION_TAG = 'world-action.campaign.resolve-active-hook';
export const CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG =
  'world-action.campaign.request-player-response';
export const CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG =
  'world-action.campaign.advance-current-attractor';
export const CAMPAIGN_PLAYER_ACTION_RESULT_TAG =
  'world-action.campaign.present-player-action-result';
export const CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG = 'world-action.campaign.enter-active-hook';
export const CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG =
  'world-action.campaign.start-hook-encounter';

export type CampaignHookActionStage =
  | { readonly kind: 'enter'; readonly locationLabel: string }
  | { readonly kind: 'start_encounter' }
  | null;

function playerActionResult(): AiWorldAllowedAction {
  return {
    actionTag: CAMPAIGN_PLAYER_ACTION_RESULT_TAG,
    kind: 'player_action_result',
    presentation: 'stage_direction',
    completion: 'required',
    description:
      '让visibleEvents中亲卫刚刚选择的player_action真实发生到当前世界能够支持的自然停止点，并先给出具体可感知的环境反馈。输入较宽时承接最近的公开委托与当前地点，执行不越权的可见部分；不得把行动改写成亲卫说出口的话，不得让人物反问亲卫“在做什么”，不得擅自补定未表达的方向、对象、成功、发现或历史结果。若关键条件确实缺失，先呈现已经开始、受阻或能完成的部分及其可见原因，再由在场人物作出反应。',
    allowedLocationIds: [],
  };
}

function requestPlayerResponse(): AiWorldAllowedAction {
  return {
    actionTag: CAMPAIGN_REQUEST_PLAYER_RESPONSE_ACTION_TAG,
    kind: 'speak',
    presentation: 'dialogue',
    completion: 'open',
    description:
      '由当前人物把眼前冲突变成一个面向亲卫的具体问题、委托或介入机会，不预设答案，不替亲卫行动。使用sceneResponse，并让最后一项characterDialogue明确面对player；现场确实停下来等待时声明playerResponseExpectation=requested，职责要求立即回应时才声明duty_required。',
    allowedLocationIds: [],
    requiredFollowupCharacterIds: [],
    interactionObligationKind: null,
  };
}

function openActions(canReply: boolean): readonly AiWorldAllowedAction[] {
  return [
    ...(canReply
      ? [
          {
            actionTag: 'world-action.campaign.respond-to-player',
            kind: 'speak' as const,
            presentation: 'dialogue' as const,
            completion: 'open' as const,
            description: '回应亲卫在当前现场的原话，不替亲卫行动，也不宣告数值或结算',
            allowedLocationIds: [],
          },
        ]
      : []),
    {
      actionTag: 'world-action.campaign.act-in-current-scene',
      kind: 'act',
      presentation: 'stage_direction',
      completion: 'open',
      description: '依据当前人物设定、亲历事件与现场条件采取一项真实可见的行动',
      allowedLocationIds: [],
    },
    {
      actionTag: 'world-action.campaign.observe-current-scene',
      kind: 'observe',
      presentation: 'stage_direction',
      completion: 'open',
      description: '表现当前人物基于现场可见事实作出的观察与反应',
      allowedLocationIds: [],
    },
    {
      actionTag: 'world-action.campaign.wait-in-scene',
      kind: 'wait',
      presentation: 'stage_direction',
      completion: 'open',
      description: '保持人物当前意图与现场连续性',
      allowedLocationIds: [],
    },
  ];
}

function resolveHookAction(hook: CampaignSceneHookDefinition): AiWorldAllowedAction {
  return {
    actionTag: CAMPAIGN_RESOLVE_HOOK_ACTION_TAG,
    kind: 'act',
    presentation: 'stage_direction',
    completion: 'required',
    description: `让当前冲突形成一项新的、可见且可追溯的变化。张力：${hook.tension} 风险：${hook.stakes.join('；')} 权限边界：${hook.authorityBoundary} 必须承接visibleEvents中玩家已经造成的事实、人物记忆、承诺和代价；不规定玩家采用哪种办法，也不得把玩家介入还原成默认过程。`,
    allowedLocationIds: [],
  };
}

function enterHookAction(
  hook: CampaignSceneHookDefinition,
  locationLabel: string,
): AiWorldAllowedAction {
  return {
    actionTag: CAMPAIGN_ENTER_ACTIVE_HOOK_ACTION_TAG,
    kind: 'move',
    presentation: 'stage_direction',
    completion: 'required',
    description: `让当前人物带领随行队伍从眼前地点自然前往${locationLabel}，明确写出途中承接和已经抵达，不得瞬移。抵达即是本轮停止点：不得出现或建立新人物，不得开始抵达后的相遇、对话、留书、交接或历史结果。`,
    allowedLocationIds: [hook.locationId],
  };
}

function startHookEncounterAction(hook: CampaignSceneHookDefinition): AiWorldAllowedAction {
  const encounter = hook.encounter!;
  return {
    actionTag: CAMPAIGN_START_HOOK_ENCOUNTER_ACTION_TAG,
    kind: 'act',
    presentation: 'stage_direction',
    completion: 'required',
    description:
      '从visibleEvents最后已经抵达的状态直接开始，worldActionResult.before留空。不得重演前情、再次等待玩家，也不得替没有新player_action的亲卫回应或行动。先让establishCharacterIds中的当地人物自然进入眼前，再由actor采取行动；requiredSceneSpeakerIds中的双方必须亲自开口并使交接形成可见结果。不得停在叫人、准备、递到面前或等待回应。',
    allowedLocationIds: [],
    establishCharacterIds: encounter.characterIds.map(stableId.character),
  };
}

function advanceAttractorAction(current: AiWorldCurrentAttractorContext): AiWorldAllowedAction {
  return {
    actionTag: CAMPAIGN_ADVANCE_ATTRACTOR_ACTION_TAG,
    kind: 'act',
    presentation: 'stage_direction',
    completion: 'required',
    description: `用当前世界状态自然形成历史节点“${current.label}”：${current.bridgeInstruction}。必须在本轮完整展示新的可见变化并满足不可破坏条件；不得把它伪装成互动钩子的固定答案。`,
    allowedLocationIds: [],
  };
}

export function campaignActions(
  canReply: boolean,
  autonomous: boolean,
  canCompletePlayerOwned: boolean,
  hook: CampaignSceneHookDefinition | null,
  current: AiWorldCurrentAttractorContext | null,
  mayAdvanceAttractor: boolean,
  playerActionRequested = false,
  openScene = false,
  hookStage: CampaignHookActionStage = null,
): readonly AiWorldAllowedAction[] {
  if (playerActionRequested) return [playerActionResult()];
  if (hook !== null && hookStage?.kind === 'enter') {
    return [enterHookAction(hook, hookStage.locationLabel)];
  }
  if (hook !== null && hookStage?.kind === 'start_encounter') {
    return [startHookEncounterAction(hook)];
  }
  if (
    autonomous &&
    openScene &&
    hook?.participation === 'player_owned' &&
    !canCompletePlayerOwned
  ) {
    return [requestPlayerResponse()];
  }
  const open = openActions(canReply);
  const resolution =
    hook === null || (hook.participation === 'player_owned' && !canCompletePlayerOwned)
      ? []
      : [resolveHookAction(hook)];
  const playerOwnedHookStillOpen = hook?.participation === 'player_owned';
  const progression =
    current !== null && mayAdvanceAttractor && !playerOwnedHookStillOpen
      ? [advanceAttractorAction(current)]
      : [];
  if (!autonomous) return [...open, ...resolution, ...progression];
  const required = [...resolution, ...progression];
  return required.length > 0 ? required : open;
}
