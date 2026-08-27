import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

const tent = 'location.act5.command-tent';
const field = 'location.act5.bowang-preparation';

export const ACT5_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act5.new-command',
  ordinal: 5,
  label: '第五幕',
  title: '新军初合',
  entrySceneId: 'scene.act5.command-doubts',
  entryLocationId: tent,
  entryPresentCharacterIds: ['liu-bei', 'zhuge-liang', 'guan-yu', 'zhang-fei'],
  participantCharacterIds: ['liu-bei', 'zhuge-liang', 'guan-yu', 'zhang-fei'],
  locations: [
    {
      locationId: tent,
      label: '新野中军帐',
      description: '孔明初掌军务，夏侯惇来势与军令权责都需说清。',
      tags: ['command', 'camp'],
    },
    {
      locationId: field,
      label: '博望备战地',
      description: '引火物、风向、撤路和备用信号等待逐项核验。',
      tags: ['preparation', 'bowang'],
    },
  ],
  entryDutyId: 'duty.act5.order-verification',
  entryAssignment: { kind: 'default' },
  settlement: {
    kind: 'standard',
    dutyResultSourceId: 'summary-source.act5.new-command.duty-result',
    costSourceId: 'summary-source.act5.new-command.cost',
    publicVictorySourceId: null,
  },
  publicEvaluationOwnerId: 'zhuge-liang',
  exitAttractorId: 'attractor.act5.generals-obey-orders',
  milestoneText: '夏侯惇来攻，刘备明确孔明调度权；关张保留疑虑但接受可执行军令，博望部署完成。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act5.command-doubts',
      sceneId: 'scene.act5.command-doubts',
      locationId: tent,
      tension: '孔明初掌军务，关张的疑虑、刘备的授权与即将到来的敌情必须同时变成可执行的协作。',
      stakes: ['权责含混会让军令在战前失真。', '用威压替代澄清会留下更深的协作裂缝。'],
      authorityBoundary: '可以记录执行疑点和请主君澄清权责，不得替主君授权或替孔明压服将领。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act5.xiahoudun-attacks',
      activation: { untilAttractorIds: ['attractor.act5.xiahoudun-attacks'] },
    }),
    sceneHook({
      hookId: 'opportunity.act5.inspect-field',
      sceneId: 'scene.act5.inspect-field',
      locationId: field,
      tension:
        '有限时间里，引火物、风向、撤路和备用信号不能同时达到理想状态，任何遗漏都会转移风险。',
      stakes: ['核验不足会让整体部署建立在旧信息上。', '过度追求完备可能错过部署窗口。'],
      authorityBoundary:
        '可以核验现场条件、留下标记并报告风险，不得用目测或旧记录冒充战前复查，也不得擅改整体军令。',
      ownerCharacterId: 'zhuge-liang',
      isRemediation: false,
      participation: 'ambient',
      attractorId: 'attractor.act5.kongming-deploys-bowang',
      activation: {
        attractorIds: ['attractor.act5.xiahoudun-attacks'],
        untilAttractorIds: ['attractor.act5.kongming-deploys-bowang'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act5.repair-risk',
      sceneId: 'scene.act5.repair-risk',
      locationId: field,
      tension: '部署完成后仍可能留下职责内缺口，有限资源只能优先修复最可能破坏协同的一项。',
      stakes: [
        '补救能恢复部分能力，但无法抹去已经发生的失误。',
        '隐瞒残余风险会把代价转嫁给战时同伴。',
      ],
      authorityBoundary: '可以修复并复核职责内已知缺口，不得隐瞒风险、删除原失误事实或改写军令。',
      ownerCharacterId: 'zhuge-liang',
      isRemediation: true,
      participation: 'player_owned',
      activation: { attractorIds: ['attractor.act5.kongming-deploys-bowang'] },
    }),
  ],
};
