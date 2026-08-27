import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

const camp = 'location.act2.xinye-camp';
const road = 'location.act2.departure-road';

export const ACT2_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act2.xushu-departure',
  ordinal: 2,
  label: '第二幕',
  title: '临岐荐贤',
  entrySceneId: 'scene.act2.verify-messenger',
  entryLocationId: camp,
  entryPresentCharacterIds: ['liu-bei', 'xu-shu', 'sun-qian'],
  participantCharacterIds: ['liu-bei', 'xu-shu', 'sun-qian'],
  locations: [
    {
      locationId: camp,
      label: '新野营中',
      description: '来使携书而至，书信牵动徐庶母亲安危。',
      tags: ['camp', 'messenger'],
    },
    {
      locationId: road,
      label: '新野驿道',
      description: '离营人马已备，送别与护送都必须守住分寸。',
      tags: ['road', 'departure'],
    },
  ],
  entryDutyId: 'duty.act2.messenger-and-escort',
  entryAssignment: { kind: 'default' },
  settlement: {
    kind: 'standard',
    dutyResultSourceId: 'summary-source.act2.xushu-departure.duty-result',
    costSourceId: 'summary-source.act2.xushu-departure.cost',
    publicVictorySourceId: null,
  },
  publicEvaluationOwnerId: 'xu-shu',
  exitAttractorId: 'attractor.act2.xushu-recommends-kongming',
  milestoneText: '书信进入新野，徐庶因母亲安危选择赴许昌，并在临别时荐举诸葛亮。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act2.verify-messenger',
      sceneId: 'scene.act2.verify-messenger',
      locationId: camp,
      tension: '来书足以迫使徐庶立即面对母亲安危，但使者、印记与来路只能提供有限可信度。',
      stakes: ['贸然相信可能落入伪书圈套', '过度扣查会延误徐庶判断', '无证据定罪会伤及无辜使者'],
      authorityBoundary:
        '亲卫可以查验印记、行程、驿证并报告不确定性；不得扣留使者、阻止书信抵达或替徐庶决定去留。',
      ownerCharacterId: 'sun-qian',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act2.forged-letter-arrives',
      activation: { untilAttractorIds: ['attractor.act2.forged-letter-arrives'] },
    }),
    sceneHook({
      hookId: 'opportunity.act2.face-filial-choice',
      sceneId: 'scene.act2.xushu-choice',
      locationId: camp,
      tension:
        '书信真伪仍有疑点，徐庶却不能把母亲可能受难的风险当作不存在；忠义、孝义和军中现实同时施压。',
      stakes: ['强留会伤害徐庶自主与孝义', '轻率放行可能暴露军务与人员', '含混承诺会留下后续失信'],
      authorityBoundary:
        '亲卫可以说明疑点、询问所需、安排职责内协助；不得羞辱、强留或替徐庶作出选择。',
      ownerCharacterId: 'xu-shu',
      isRemediation: false,
      participation: 'ambient',
      attractorId: 'attractor.act2.xushu-leaves',
      activation: {
        attractorIds: ['attractor.act2.forged-letter-arrives'],
        untilAttractorIds: ['attractor.act2.xushu-leaves'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act2.farewell-repair',
      sceneId: 'scene.act2.farewell',
      locationId: road,
      tension: '徐庶已经离营，临别托付、护送风险与刘备此后的求贤道路仍需要有人据实承接。',
      stakes: [
        '承诺过多会在后续失信',
        '交接含混会让疑点和军务断档',
        '送别情绪可能掩盖尚未处理的风险',
      ],
      authorityBoundary:
        '亲卫可以复述托付、补齐记录、协助护送或明确拒绝；不得承诺超出能力的结果或替徐庶完成荐贤。',
      ownerCharacterId: 'xu-shu',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act2.xushu-recommends-kongming',
      activation: { attractorIds: ['attractor.act2.xushu-leaves'] },
    }),
  ],
};
