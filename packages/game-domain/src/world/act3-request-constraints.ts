import type { AiWorldTurnMode, WorldCharacterState, WorldState } from '@longzhong/contracts';

import { act3StoryProgressionDestination } from './act3-progression';

export function act3WorldRequestConstraints(
  state: WorldState,
  actor: WorldCharacterState,
  playerInput: string | undefined,
  hasPreviousActorEvent: boolean,
  turnMode: AiWorldTurnMode,
): string[] {
  const currentLocation = state.locations.find(
    (location) => location.locationId === actor.locationId,
  );
  const progressionDestination =
    playerInput === undefined && hasPreviousActorEvent
      ? act3StoryProgressionDestination(state, actor)
      : null;
  const progressionLocation = state.locations.find(
    (location) => location.locationId === progressionDestination,
  );
  const definition = state.attractors.find((item) => item.status !== 'satisfied');
  const earlierBeatResponders =
    state.activeInteraction?.completedActorIds.filter(
      (characterId) => characterId !== actor.characterId,
    ) ?? [];
  return [
    '不得声称经历了visibleEvents尚未记录的拜访、会面、离开或结果，也不得提前排定“明日、后日再来”或第二次、第三次拜访；只有当前未遇已经发生后，人物才能基于该结果决定下一步。',
    '只有actor与supportingActors中的批准人物可以各自说话，不得替未批准人物发言；行动、目的地与历史推进只属于actor。不在presentCharacters中的人物可以被谈到，但不得被直接称呼、观察、等待回答或写成眼前可见。',
    '玩家原话的说话者始终是玩家，不得把玩家的话、笑或行动归给刘备或其他人。',
    '不要提及系统、模型、吸引子、数值或未来必然事件。',
    '称谓必须与基础主从或社会关系、当前态度和已记录证据一致；任何称谓本身都不能建立新关系。',
    ...(turnMode === 'story_advance'
      ? [
          'actor只表示对所选行动负责，不表示舞台说明由其说出口。任何批准人物开口都必须另用dialogue节拍，并声明自己的speakerId与真实addressedCharacterIds；没有人物开口时使用stage_direction。',
        ]
      : []),
    ...(turnMode === 'player_reply'
      ? [
          '玩家原话必须在本轮得到可感知的回应；若其中有明确问题，先直接回答。不得用推进当前目标、重复既定安排或对无关人物说话来冒充回应。',
        ]
      : []),
    ...(earlierBeatResponders.length === 0
      ? []
      : [
          `同一现场节拍里已有${earlierBeatResponders.join('、')}先作出公开回应；必须承接这个新变化，形成自己的判断或行动，不得覆盖前一个人物已经形成的结果。相同称呼或句式本身不构成错误。`,
        ]),
    ...(turnMode === 'observer_reaction'
      ? [
          '你是观察者插话：只能基于自己听见的玩家原话和自身连续性作出反应；不得移动场景、完成历史节点、替玩家或其他人物承诺。',
        ]
      : []),
    ...(turnMode === 'npc_reply'
      ? [
          '本轮是对同一现场节拍中另一位人物公开发问的直接回答。必须回答replyToEvent里的问题，不得把那句话归给玩家，不得越过回答直接推进下一场。',
        ]
      : []),
    ...(currentLocation === undefined
      ? []
      : [
          progressionLocation === undefined
            ? `当前地点是${currentLocation.label}（${currentLocation.locationId}）：${currentLocation.description}。台词和动作必须从这里发生，不得套用其他地点的出门、赶路或抵达描写。`
            : `当前剧情从${currentLocation.label}开始；本轮允许一次跨越必要路途或间隔，并必须最终建立${progressionLocation.label}这一现场。不要停在出门、赶路或“往某处去”的中间状态。`,
        ]),
    ...(playerInput === undefined && hasPreviousActorEvent
      ? [
          '“继续现场”只是玩家操作界面节奏，不是玩家角色说话、同意、承诺或采取行动；不得写成“好，你既然愿意”等回应。本轮必须一次推进到allowedActions所描述的下一个有意义剧情现场，不得换一种说法重复同一决定、准备、赶路或动作。',
        ]
      : []),
    ...(definition?.status === 'bridging'
      ? ['当前处境需要尽快形成符合人物动机且承接已有事实的行动。']
      : []),
  ];
}
