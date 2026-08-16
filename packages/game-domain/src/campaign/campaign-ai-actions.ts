import type { AiWorldAllowedAction, AiWorldCurrentAttractorContext } from '@longzhong/contracts';

export const CAMPAIGN_BRIDGE_ACTION_TAG = 'world-action.campaign.advance-current-attractor';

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

export function campaignActions(
  canReply: boolean,
  current: AiWorldCurrentAttractorContext | null,
  mayAdvance: boolean,
): readonly AiWorldAllowedAction[] {
  if (current?.status !== 'bridging' || !mayAdvance) return openActions(canReply);
  return [
    {
      actionTag: CAMPAIGN_BRIDGE_ACTION_TAG,
      kind: 'act',
      presentation: 'stage_direction',
      completion: 'required',
      description: `在不破坏既有事实、人物权责与现场连续性的前提下，形成“${current.label}”所需的完整可见桥接结果：${current.bridgeInstruction}`,
      allowedLocationIds: [],
    },
  ];
}
