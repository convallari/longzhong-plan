import type { CampaignSceneOpportunityDefinition } from '@longzhong/chapter-content';
import type { AiWorldAllowedAction, AiWorldCurrentAttractorContext } from '@longzhong/contracts';

export const CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG =
  'world-action.campaign.advance-current-opportunity';

function responseAction(): AiWorldAllowedAction {
  return {
    actionTag: 'world-action.campaign.respond-to-player',
    kind: 'speak',
    presentation: 'dialogue',
    completion: 'open',
    description:
      '处理亲卫当前表达；可以直接说明，也可以让紧接发生的可观察变化帮助理解，不替亲卫行动或宣告结算',
    allowedLocationIds: [],
  };
}

function orientationSceneAction(): AiWorldAllowedAction {
  return {
    actionTag: 'world-action.campaign.orient-through-current-scene',
    kind: 'observe',
    presentation: 'stage_direction',
    completion: 'open',
    description:
      '让紧接发生的一项可观察变化澄清亲卫当前疑点；变化必须提供理解所需的新线索，不得只推进无关目标',
    allowedLocationIds: [],
  };
}

function openActions(
  canReply: boolean,
  focusedResponse: boolean,
  orientationMayContinue: boolean,
): readonly AiWorldAllowedAction[] {
  if (focusedResponse) {
    return orientationMayContinue
      ? [responseAction(), orientationSceneAction()]
      : [responseAction()];
  }
  return [
    ...(canReply ? [responseAction()] : []),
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

export function campaignActions(
  canReply: boolean,
  focusedResponse: boolean,
  orientationMayContinue: boolean,
  autonomous: boolean,
  canCompletePlayerOwned: boolean,
  opportunity: CampaignSceneOpportunityDefinition | null,
  current: AiWorldCurrentAttractorContext | null,
): readonly AiWorldAllowedAction[] {
  if (opportunity === null) {
    return openActions(canReply, focusedResponse, orientationMayContinue);
  }
  const mappedMilestone =
    current !== null && opportunity.completionAttractorId === current.attractorId ? current : null;
  const milestone =
    mappedMilestone !== null
      ? `本轮还必须完整形成原著节点“${mappedMilestone.label}”：${mappedMilestone.bridgeInstruction}`
      : '本轮不得申报原著吸引子完成；只收束当前现场机会。';
  const advanceAction = {
    actionTag: CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG,
    kind: 'act' as const,
    presentation: 'stage_direction' as const,
    completion: 'required' as const,
    description: `收束当前结构化现场机会“${opportunity.title}”，形成一项不可与旧事件互换的完整可见变化。目标：${opportunity.objective} 职责边界：${opportunity.dutyBoundary} 必须承接visibleEvents中玩家已经造成的事实、人物记忆、承诺和代价，不得把玩家介入还原成默认过程。${milestone}`,
    allowedLocationIds: [],
  };
  if (opportunity.participation === 'player_owned') {
    if (!canCompletePlayerOwned) {
      return openActions(canReply, focusedResponse, orientationMayContinue);
    }
    return autonomous
      ? [advanceAction]
      : [...openActions(canReply, focusedResponse, orientationMayContinue), advanceAction];
  }
  return autonomous
    ? [advanceAction]
    : openActions(canReply, focusedResponse, orientationMayContinue);
}
