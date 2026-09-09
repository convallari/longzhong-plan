import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

const location = 'location.act1.xinye-field';
const formationPremise = [
  '可见事实：曹仁阵中轻兵与小旗轮换了位置。',
  '可见事实：中军大旗、粮车重辙与两处营门没有移动。',
  '专业推断：主力未随换位移动；换位意在遮掩主力所在，并混淆各门虚实。',
  '回答边界：人物应说明可见事实与推断依据，不把未发生的战果或后续原著节点当作已知事实。',
] as const;

const formationGrounding = {
  observationPolicy: 'closed_until_authorized',
  establishedFacts: [
    {
      factId: 'fact.act1.light-troops-shifted',
      summary: '曹仁阵中轻兵轮换了位置。',
    },
    {
      factId: 'fact.act1.small-flags-shifted',
      summary: '阵中小旗随轻兵轮换了位置。',
    },
    {
      factId: 'fact.act1.central-banner-still',
      summary: '中军大旗没有移动。',
    },
    {
      factId: 'fact.act1.heavy-cart-tracks-still',
      summary: '粮车重辙没有变化。',
    },
    {
      factId: 'fact.act1.main-gates-still',
      summary: '两处营门没有变化。',
    },
  ],
  supportedInferences: [
    {
      inferenceId: 'inference.act1.main-force-did-not-shift',
      summary: '主力没有随轻兵与小旗一同换位。',
      basisFactIds: [
        'fact.act1.central-banner-still',
        'fact.act1.heavy-cart-tracks-still',
        'fact.act1.main-gates-still',
      ],
      supportedWhenFactId: 'fact.act1.main-force-not-shifted',
    },
    {
      inferenceId: 'inference.act1.rotation-conceals-disposition',
      summary: '这次换位可能意在遮掩主力所在，并混淆各门虚实。',
      basisFactIds: [
        'fact.act1.light-troops-shifted',
        'fact.act1.small-flags-shifted',
        'fact.act1.central-banner-still',
        'fact.act1.heavy-cart-tracks-still',
        'fact.act1.main-gates-still',
      ],
    },
  ],
  unresolvedQuestions: [
    '哪一处具体阵门可供安全突入，尚未由当前观察确定。',
    '何处是否另有伏兵，尚未由当前观察确定。',
  ],
} as const;

export const ACT1_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act1.xinye-trial',
  ordinal: 1,
  label: '第一幕',
  title: '新野试锋',
  entrySceneId: 'scene.act1.verify-formation',
  entryLocationId: location,
  entryPresentCharacterIds: ['liu-bei', 'xu-shu', 'zhao-yun'],
  participantCharacterIds: ['liu-bei', 'xu-shu', 'zhao-yun'],
  locations: [
    {
      locationId: location,
      label: '新野阵前',
      description: '曹仁列阵逼近，轻兵与小旗正在换位，中军大旗、车辙和营门却没有移动。',
      tags: ['battlefield', 'xinye', 'daylight'],
    },
  ],
  entryDutyId: 'duty.act1.field-verification',
  entryAssignment: { kind: 'default' },
  settlement: {
    kind: 'standard',
    dutyResultSourceId: 'summary-source.act1.xinye-trial.duty-result',
    costSourceId: 'summary-source.act1.xinye-trial.cost',
    publicVictorySourceId: null,
  },
  publicEvaluationOwnerId: 'liu-bei',
  exitAttractorId: 'attractor.act1.caoren-setback',
  milestoneText: '徐庶据阵势作出判断，赵云依令破阵，曹仁受挫退却；主功仍归军师与主将。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act1.verify-approach',
      sceneId: 'scene.act1.verify-formation',
      locationId: location,
      tension:
        '徐庶必须尽快判断曹仁阵势，但眼前证据只能证明轻重换位不同步，不能直接确定阵门与伏兵。',
      stakes: ['过早定论可能误导破阵', '继续核验会消耗临阵时间', '错误信息会损害后续协同'],
      authorityBoundary: '亲卫可以观察、追问、质疑和报告依据；阵势判断归徐庶，破阵指挥归赵云。',
      ownerCharacterId: 'xu-shu',
      isRemediation: false,
      participation: 'player_owned',
      premise: formationPremise,
      grounding: formationGrounding,
      attractorId: 'attractor.act1.xushu-recognizes-formation',
      activation: { untilAttractorIds: ['attractor.act1.xushu-recognizes-formation'] },
    }),
    sceneHook({
      hookId: 'opportunity.act1.support-breakthrough',
      sceneId: 'scene.act1.support-breakthrough',
      locationId: location,
      tension: '赵云需要抓住破阵窗口，阵外信号、接应和撤路却可能因战场变化彼此牵制。',
      stakes: ['信号中断会破坏协同', '冒进会暴露撤路与人员', '迟疑可能错失破阵窗口'],
      authorityBoundary:
        '亲卫可以维持信号、接应、求援或报告异常；不得离岗突阵或夺取赵云的破阵主功。',
      ownerCharacterId: 'zhao-yun',
      isRemediation: false,
      participation: 'ambient',
      miniGameScenarioId: 'scenario.act1.signal-drill',
      attractorId: 'attractor.act1.zhaoyun-breaks-formation',
      activation: {
        attractorIds: ['attractor.act1.xushu-recognizes-formation'],
        untilAttractorIds: ['attractor.act1.zhaoyun-breaks-formation'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act1.debrief-repair',
      sceneId: 'scene.act1.debrief',
      locationId: location,
      tension: '战果已经形成，但个人疏漏、局部代价与名将主功必须同时得到如实交代。',
      stakes: ['掩饰会损害信义', '冒领会破坏人物关系', '承认失误可能带来即时责问'],
      authorityBoundary:
        '亲卫可以补齐记录、承认代价和提出补救；不得删除失败事实或冒领徐庶、赵云之功。',
      ownerCharacterId: 'liu-bei',
      isRemediation: true,
      participation: 'player_owned',
      activation: { attractorIds: ['attractor.act1.zhaoyun-breaks-formation'] },
    }),
  ],
};
