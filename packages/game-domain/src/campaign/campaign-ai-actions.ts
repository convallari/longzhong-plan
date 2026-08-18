import type { CampaignSceneOpportunityDefinition } from '@longzhong/chapter-content';
import type { AiWorldAllowedAction, AiWorldCurrentAttractorContext } from '@longzhong/contracts';

export const CAMPAIGN_ADVANCE_OPPORTUNITY_ACTION_TAG =
  'world-action.campaign.advance-current-opportunity';
export const CAMPAIGN_INVESTIGATE_CURRENT_SCENE_ACTION_TAG =
  'world-action.campaign.investigate-current-scene';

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
          {
            actionTag: CAMPAIGN_INVESTIGATE_CURRENT_SCENE_ACTION_TAG,
            kind: 'observe' as const,
            presentation: 'stage_direction' as const,
            completion: 'open' as const,
            description:
              '执行玩家请求且人物在当前地点、当前时刻和自身能力内可以立即完成的一次查证；本轮必须以phase=action_result给出一项直接可见结果，不能只准备、重复旧观察、完成历史结算或再追加一层待查线索',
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

export function campaignActions(
  canReply: boolean,
  autonomous: boolean,
  canCompletePlayerOwned: boolean,
  opportunity: CampaignSceneOpportunityDefinition | null,
  current: AiWorldCurrentAttractorContext | null,
): readonly AiWorldAllowedAction[] {
  if (opportunity === null) return openActions(canReply);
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
    if (!canCompletePlayerOwned) return openActions(canReply);
    return autonomous ? [advanceAction] : [...openActions(canReply), advanceAction];
  }
  return autonomous ? [advanceAction] : openActions(canReply);
}
