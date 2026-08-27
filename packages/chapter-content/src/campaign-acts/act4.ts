import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

const road = 'location.act4.cottage-road';
const outside = 'location.act4.cottage-outer-post';

export const ACT4_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act4.third-visit',
  ordinal: 4,
  label: '第四幕',
  title: '三顾隆中',
  entrySceneId: 'scene.act4.third-visit-preparation',
  entryLocationId: road,
  entryPresentCharacterIds: ['liu-bei', 'guan-yu', 'zhang-fei'],
  participantCharacterIds: ['liu-bei', 'guan-yu', 'zhang-fei', 'zhuge-liang'],
  locations: [
    {
      locationId: road,
      label: '草庐山道',
      description: '第三次求访已近草庐，刘备将在半里外下马。',
      tags: ['road', 'ceremony'],
    },
    {
      locationId: outside,
      label: '草庐外侧',
      description: '关张与从者在外照应，刘备独候阶下。',
      tags: ['cottage', 'outer-post'],
    },
  ],
  entryDutyId: 'duty.act4.outer-arrangements',
  entryAssignment: { kind: 'default' },
  settlement: {
    kind: 'standard',
    dutyResultSourceId: 'summary-source.act4.third-visit.duty-result',
    costSourceId: 'summary-source.act4.third-visit.cost',
    publicVictorySourceId: null,
  },
  publicEvaluationOwnerId: 'liu-bei',
  exitAttractorId: 'attractor.act4.kongming-serves',
  milestoneText:
    '刘备半里下马、独候阶下；关羽劝止张飞后孔明自然醒来，二人私谈隆中对，孔明决定出山。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act4.prepare-third-visit',
      sceneId: 'scene.act4.third-visit-preparation',
      locationId: road,
      tension: '前两访留下的经验必须转成实际准备，但礼数、安静候见与人马安排互相牵制。',
      stakes: ['准备不足会让长时间候见失去秩序。', '越俎代庖又会损害刘备亲自求贤的分寸。'],
      authorityBoundary: '可以核对外侧分工与行装，不得替刘备改变求访礼数或作出承诺。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act4.dismount-half-li',
      activation: { untilAttractorIds: ['attractor.act4.dismount-half-li'] },
    }),
    sceneHook({
      hookId: 'opportunity.act4.zhangfei-concern',
      sceneId: 'scene.act4.zhangfei-concern',
      locationId: outside,
      tension: '漫长等待使张飞把兄长受慢待与外侧安静职责看成冲突，关羽又必须保留自己的劝止责任。',
      stakes: ['失控会惊扰草庐并破坏求贤礼数。', '简单压服张飞会抹去他保护兄长的真实动机。'],
      authorityBoundary: '可以说明事实和外侧守候安排，不得羞辱张飞、附和纵火或替关羽完成劝止。',
      ownerCharacterId: 'zhang-fei',
      isRemediation: false,
      participation: 'ambient',
      attractorId: 'attractor.act4.guan-yu-restrains-zhang-fei',
      activation: {
        attractorIds: ['attractor.act4.liu-bei-waits-alone'],
        untilAttractorIds: ['attractor.act4.kongming-wakes-naturally'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act4.kongming-wakes',
      sceneId: 'scene.act4.kongming-wakes',
      locationId: outside,
      tension: '外侧风波已经平息，刘备仍守礼静候；孔明应在不受催逼的情况下自然醒来并与刘备相见。',
      stakes: [
        '过早惊扰会破坏三顾的礼数。',
        '只有叙述醒来却不建立相见，会让人物在场状态与玩家所见脱节。',
      ],
      authorityBoundary: '可以继续安静候见，不得由亲卫催醒孔明、代替刘备求见或进入私谈。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'ambient',
      encounter: {
        characterIds: ['zhuge-liang'],
        requiredResponderCharacterIds: ['zhuge-liang'],
      },
      attractorId: 'attractor.act4.kongming-wakes-naturally',
      activation: {
        attractorIds: ['attractor.act4.guan-yu-restrains-zhang-fei'],
        untilAttractorIds: ['attractor.act4.kongming-wakes-naturally'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act4.knowledge-return',
      sceneId: 'scene.act4.return-preparation',
      locationId: outside,
      tension: '现实玩家见到了草堂内的谈话，但亲卫角色只能依据刘备后来明确转述的内容行动。',
      stakes: [
        '把读者信息当成亲历事实会破坏人物知识连续性。',
        '转述过少又会让后续职责失去可执行依据。',
      ],
      authorityBoundary: '可以记录刘备明确转述的行动要点，不得把读者过场冒充亲耳所闻。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act4.kongming-serves',
      activation: {
        attractorIds: ['attractor.act4.longzhong-private-counsel'],
      },
      readerInterlude: {
        actionTag: 'world-action.act4.reader-longzhong-counsel',
        beats: [
          '读者过场：草堂之内，刘备屏退从人，请诸葛亮指点天下大势；门外亲卫并未听见这段完整谈话。',
          '诸葛亮先辨曹操已经挟天子而据北方，兵势与谋臣皆盛，此时不可与之争锋。',
          '继而论孙权据有江东三世，国险民附、贤能为用，只可结援，不宜把他视作眼前可取之地。',
          '荆州北据汉沔，利尽南海，东连吴会，西通巴蜀，是用武之国；主人不能守，是天所以资将军。',
          '益州险塞沃野，刘璋暗弱，北有张鲁，民殷国富而不知存恤；荆益由此成为长期立足之处。',
          '若能跨有荆益，保其岩阻，西和诸戎、南抚夷越，外结孙权、内修政理，便可等待天下有变。',
          '届时一上将率荆州之军向宛洛，将军自率益州之众出秦川，天下响应，汉室可兴。',
          '刘备闻言称善。此段只向现实玩家展示；亲卫角色此时仍在外侧，其后只能使用刘备明确转述的行动要点。',
        ],
        factEffects: { 'fact.act4.reader-only-longzhong-counsel': true },
      },
    }),
  ],
};
