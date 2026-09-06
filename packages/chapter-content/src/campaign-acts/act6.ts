import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

const field = 'location.act6.bowang-field';

export const ACT6_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act6.bowang',
  ordinal: 6,
  label: '第六幕',
  title: '火照博望',
  entrySceneId: 'scene.act6.accept-duty',
  entryLocationId: field,
  entryPresentCharacterIds: ['zhuge-liang', 'zhao-yun', 'guan-yu', 'zhang-fei'],
  participantCharacterIds: ['zhuge-liang', 'zhao-yun', 'guan-yu', 'zhang-fei'],
  locations: [
    {
      locationId: field,
      label: '博望伏击区',
      description: '诱敌、伏击与火攻已经部署，亲卫只负责被明确委派的局部环节。',
      tags: ['battlefield', 'fire', 'night'],
    },
  ],
  entryDutyId: 'duty.act6.assigned',
  entryAssignment: { kind: 'bowang_deterministic' },
  settlement: {
    kind: 'bowang',
    dutyResultSourceId: 'summary-source.act6.duty-result',
    costSourceId: 'summary-source.act6.cost',
    publicVictorySourceId: 'summary-source.act6.public-victory',
  },
  publicEvaluationOwnerId: 'zhuge-liang',
  exitAttractorId: 'attractor.act6.bowang-victory',
  milestoneText:
    '赵云完成诱敌，关张执行伏击，孔明调度火攻并取得公开首胜；你所担的一环和其中的损失，另在此页记下。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act6.accept-boundary',
      sceneId: 'scene.act6.accept-duty',
      locationId: field,
      tension: '战前委派必须在未知现场条件下变成清楚边界，既不能含混，也不能包揽名将和邻队职责。',
      stakes: ['边界不清会在诱敌窗口造成重复或空缺。', '越权承担会破坏整体伏击时序。'],
      authorityBoundary: '可以确认自己的局部职责、触发条件与回报点，不得包揽邻队或名将职责。',
      ownerCharacterId: 'zhuge-liang',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act6.lure-enemy',
      activation: { untilAttractorIds: ['attractor.act6.lure-enemy'] },
    }),
    sceneHook({
      hookId: 'opportunity.act6.handle-anomaly',
      sceneId: 'scene.act6.handle-anomaly',
      locationId: field,
      tension: '烟尘、错旗或伤员可能使局部职责受阻，现场必须在自行处置与及时回报之间判断。',
      stakes: ['迟疑会错过火攻窗口。', '越权调动邻队会破坏孔明的整体调度。'],
      authorityBoundary: '可以启用职责内备用方案或回报异常，不得越权调动邻队或擅改整体时序。',
      ownerCharacterId: 'zhuge-liang',
      isRemediation: false,
      participation: 'ambient',
      miniGameScenarioId: 'scenario.act6.bowang-route',
      attractorId: 'attractor.act6.ambush-and-fire',
      activation: {
        attractorIds: ['attractor.act6.lure-enemy'],
        untilAttractorIds: ['attractor.act6.ambush-and-fire'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act6.after-action-report',
      sceneId: 'scene.act6.after-action-report',
      locationId: field,
      tension: '公开首胜已经属于全军，但个人职责中的完成、失误、补救与代价仍须如实结算。',
      stakes: ['隐瞒失误会破坏之后的可信协作。', '冒领首胜会抹去孔明调度与诸将执行的共同结果。'],
      authorityBoundary:
        '可以报告职责结果、异常、补救和风险，不得隐瞒失误、删除代价或冒领博望首胜。',
      ownerCharacterId: 'zhuge-liang',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act6.bowang-victory',
      activation: { attractorIds: ['attractor.act6.ambush-and-fire'] },
    }),
  ],
};
