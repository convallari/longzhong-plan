import type { AiWorldEvolutionRequest } from '@longzhong/contracts';

export function worldRepairInstruction(
  request: AiWorldEvolutionRequest,
  content: Record<string, unknown>,
  feedback: string,
): string {
  const selectedAction = request.allowedActions.find(
    (action) => action.actionTag === content.actionTag,
  );
  const destinationInstruction =
    selectedAction?.allowedLocationIds.length === 1
      ? `所选动作的唯一合法目的地是${selectedAction.allowedLocationIds[0]}，destinationLocationId必须返回这个完整ID。`
      : selectedAction?.allowedLocationIds.length === 0
        ? '所选动作不允许移动，destinationLocationId必须返回null。'
        : '';
  const completionInstruction =
    selectedAction?.completion === 'required'
      ? selectedAction.kind === 'player_action_result'
        ? `本轮必须完整呈现“${selectedAction.description}”。screenplay第一项必须是phase=action_result的stageDirection，先写亲卫行动已经形成的可感知结果，人物只能在其后反应；不得反问亲卫在做什么。responseRequiredFromCharacterIds必须为空，并把${selectedAction.actionTag}原样写入completedActionTag。`
        : `该动作必须在本轮自行完成“${selectedAction.description}”，不得提问、等待或把回答交给别人，responseRequiredFromCharacterIds必须为空，并把${selectedAction.actionTag}原样写入completedActionTag。`
      : '';
  const obligationInstruction =
    request.interaction?.obligationId != null
      ? `当前人物正在处理${request.interaction.obligationKind ?? 'respond'}义务，interactionObligationResolution必须按实际结果返回允许枚举之一。`
      : '若本轮声明responseRequiredFromCharacterIds，还必须声明interactionObligationKind；否则两者都不得虚构。';
  const stopInstruction =
    (content.playerResponseExpectation ?? 'none') === 'none'
      ? '若自然加入的supportingActor已经发言且不是在关闭进入本场前已有的interaction义务，必须让actor在其后再用一项characterDialogue承接并收束当前微场景，不能停在配角的新问题、请求或未处理判断上。'
      : '';
  return `上一个提案未通过本地契约校验：${feedback}。${destinationInstruction}${completionInstruction}${obligationInstruction}${stopInstruction}批准人物的发言必须留在对应speakerId的characterDialogue.text，必要的短状态只放characterDialogue.delivery，stageDirection不得承载人物台词；screenplay每项只能填写一个语义槽位。supportingActorUpdates每项只能含actorId,interactionObligationResolution,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState。只修正非法字段，保持人物、玩家原话和现场连续性，重新返回完整JSON。`;
}
