import type { AiWorldEvolutionRequest } from '@longzhong/contracts';

import { worldEffectContractRepairInstruction } from './world-effect-contract';

export function worldRepairInstruction(
  request: AiWorldEvolutionRequest,
  content: Record<string, unknown>,
  feedback: string,
): string {
  const selectedAction = request.allowedActions.find(
    (action) => action.actionTag === content.actionTag,
  );
  const presentIds = [
    ...new Set([
      ...request.presentCharacters.map((character) => character.characterId),
      ...(selectedAction?.establishCharacterIds ?? []),
      'player',
    ]),
  ];
  const presenceInstruction = `本轮权威可见人物ID=[${presentIds.join(',')}]。characterDialogue.addressedCharacterIds只能使用这些ID；每个stageDirection必须返回depictedCharacterIds，逐项列出该拍中实际在行动、被观察或被置于现场的人物稳定ID，且只能使用这些ID。仅谈到缺席者时不要把其ID写入depictedCharacterIds，也不得把缺席者写成正在眼前行动或回应。即使旧visibleEvents的自由文字暗示其他人物在场，也以本列表为准，不得承接该矛盾。`;
  const screenplayShapeInstruction =
    'sceneResponse.screenplay、worldActionResult.before、worldActionResult.result、playerActionResult.result必须是JSON数组，即使只有一项也必须使用数组；空before写[]，绝不能直接填写字符串或单个剧本项对象。每个数组项必须是{stageDirection:{depictedCharacterIds:[稳定ID],text:"..."}}、{characterDialogue:{speakerId,addressedCharacterIds,text}}或{ambientVoice:{sourceLabel,text}}之一。';
  const destinationInstruction =
    selectedAction?.allowedLocationIds.length === 1
      ? `所选动作的唯一合法目的地是${selectedAction.allowedLocationIds[0]}，destinationLocationId必须返回这个完整ID。`
      : selectedAction?.allowedLocationIds.length === 0
        ? '所选动作不允许移动，destinationLocationId必须返回null。'
        : '';
  const completionInstruction =
    selectedAction?.kind === 'player_action_result'
      ? `本轮必须使用scene.playerActionResult，result至少一项且第一项是stageDirection，先写亲卫行动已经形成的可感知结果、受阻或能完成的部分，人物只能在其后反应；不得反问亲卫在做什么。responseRequiredFromCharacterIds必须为空。`
      : selectedAction?.completion === 'required'
        ? `该动作必须在本轮自行完成“${selectedAction.description}”，scene只能使用worldActionResult且status必须为success，result至少包含一项真实可见结果；不得只提问、等待、打算或把回答交给别人，responseRequiredFromCharacterIds必须为空。`
        : selectedAction?.kind === 'speak'
          ? '所选开放发言必须使用scene.sceneResponse；completion=open只表示现场钩子可以继续，不是结果状态，status不得写open。可以按人物与世界选择success、partial、failed、refused、blocked或needs_clarification，不得虚构行动结果。'
          : selectedAction === undefined
            ? ''
            : '所选开放行动必须使用scene.worldActionResult，result至少一项，并以status如实说明成功、部分完成、失败、拒绝、受阻或需要澄清。';
  const playerWaitInstruction =
    selectedAction?.requiredFollowupCharacterIds?.length === 0 &&
    selectedAction.interactionObligationKind === null
      ? '该动作明确不创建NPC跟进：responseRequiredFromCharacterIds必须为空，interactionObligationKind必须为null；等待亲卫只用playerResponseExpectation，player绝不能写入NPC跟进字段。'
      : '';
  const obligationInstruction =
    request.interaction?.obligationId != null
      ? `当前人物正在处理${request.interaction.obligationKind ?? 'respond'}义务，interactionObligationResolution必须按实际结果返回允许枚举之一。`
      : '若本轮声明responseRequiredFromCharacterIds，还必须声明interactionObligationKind；否则两者都不得虚构。';
  const requiredSpeakerInstruction =
    (request.requiredSceneSpeakerIds?.length ?? 0) === 0
      ? ''
      : `本轮requiredSceneSpeakerIds=[${request.requiredSceneSpeakerIds!.join(',')}]；其中每个人物都必须至少有一项以该完整speakerId标记的characterDialogue，不得只由另一人物转述、旁白代替或遗漏。`;
  const effectPermissions = [
    `actor(${request.actor.characterId}) allowedEffects=[${request.allowedEffects.join(',')}]`,
    ...(request.supportingActors ?? []).map(
      (supporting) =>
        `supportingActor(${supporting.actor.characterId}) allowedEffects=[${supporting.allowedEffects.join(',')}]`,
    ),
  ].join('；');
  const effectInstruction = `状态权限矩阵逐人独立：${effectPermissions}。某人物的allowedEffects未包含对应类型时，该人物的evidence、beliefUpdates、knowledgeUpdates、intentionUpdates、commitmentUpdates、matterUpdates必须在对应字段返回空数组，relationshipAttitudeUpdate必须返回null；不得为了保留上一版附带状态而改写成另一种未授权状态。`;
  const effectContract = worldEffectContractRepairInstruction(feedback);
  return `上一个提案未通过本地契约校验：${feedback}。${presenceInstruction}${screenplayShapeInstruction}${destinationInstruction}${completionInstruction}${playerWaitInstruction}${obligationInstruction}${requiredSpeakerInstruction}${effectInstruction}${effectContract}scene必须且只能填写sceneResponse、worldActionResult、playerActionResult中的一个；剧本项不得返回phase。批准人物的发言必须留在对应speakerId的characterDialogue.text，必要的短状态只放characterDialogue.delivery，stageDirection不得承载人物台词；每项只能填写一个语义槽位。不得返回completedActionTag或progressionAttractorId。supportingActorUpdates每项只能含actorId,interactionObligationResolution,evidence,beliefUpdates,knowledgeUpdates,intentionUpdates,commitmentUpdates,matterUpdates,relationshipAttitudeUpdate,emotionalState。只修正非法字段，保持人物、玩家原话和现场连续性，重新返回完整JSON。`;
}
