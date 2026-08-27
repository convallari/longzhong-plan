import { sceneHook, type CampaignActDefinition } from '../campaign-act-types';

export const ACT3_CAMPAIGN_DEFINITION: CampaignActDefinition = {
  actId: 'act3.two-visits',
  ordinal: 3,
  label: '第三幕',
  title: '两顾空山',
  entrySceneId: 'scene.act3.prepare-first-visit',
  entryLocationId: 'location.act3.xinye-residence',
  entryPresentCharacterIds: ['liu-bei', 'guan-yu', 'zhang-fei'],
  participantCharacterIds: ['liu-bei', 'guan-yu', 'zhang-fei'],
  locations: [],
  entryDutyId: 'duty.act3.retinue-preparation',
  entryAssignment: { kind: 'default' },
  settlement: {
    kind: 'standard',
    dutyResultSourceId: 'summary-source.act3.two-visits.duty-result',
    costSourceId: 'summary-source.act3.two-visits.cost',
    publicVictorySourceId: null,
  },
  publicEvaluationOwnerId: 'liu-bei',
  exitAttractorId: 'attractor.act3.decide-third-visit',
  milestoneText: '刘备两次亲访皆未遇孔明，第二访由刘备亲笔留书并交诸葛均，归途决定择日第三顾。',
  hooks: [
    sceneHook({
      hookId: 'opportunity.act3.first-preparation',
      sceneId: 'scene.act3.prepare-first-visit',
      locationId: 'location.act3.xinye-residence',
      tension: '刘备求贤心切，隆中道路、礼数、消息来源和随行秩序却都存在不确定性。',
      stakes: ['准备不足会增加途中损耗', '把传闻当事实会误导求访', '越俎代庖会损害刘备求贤礼数'],
      authorityBoundary:
        '亲卫可以核对行装、道路、来源与随行秩序；不得替刘备许诺、决定去留或把传闻写成孔明态度。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act3.first-visit-absence',
      activation: { untilAttractorIds: ['attractor.act3.first-visit-absence'] },
    }),
    sceneHook({
      hookId: 'opportunity.act3.snow-order',
      sceneId: 'scene.act3.second-visit-snow',
      locationId: 'location.act3.longzhong-village',
      tension:
        '一顾不遇没有消除刘备求贤之意，归途议论、二顾风雪和张飞不满不断抬高继续求访的现实成本。',
      stakes: ['人马和行装可能受损', '同行人物对求贤代价判断不同', '传闻与亲见混杂会污染判断'],
      authorityBoundary:
        '亲卫可以照应人马、核实消息、表达风险并维持秩序；不得替刘备取消求访或让名士替孔明承诺。',
      ownerCharacterId: 'zhang-fei',
      isRemediation: false,
      participation: 'ambient',
      attractorId: 'attractor.act3.second-visit-absence',
      activation: {
        attractorIds: ['attractor.act3.first-visit-absence'],
        untilAttractorIds: ['attractor.act3.second-visit-absence'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act3.letter-handoff',
      sceneId: 'scene.act3.letter-at-cottage',
      locationId: 'location.act3.cottage-exterior',
      tension: '二顾确认孔明不在后，刘备必须亲笔写下求贤之意，并由刚刚应声相见的诸葛均本人接收。',
      stakes: ['留书不能由亲卫代写或代交', '诸葛均没有回应前不能把书信视为已经接收'],
      authorityBoundary:
        '刘备亲自写信并当面递交；诸葛均只在结构化相遇建立后出现，并由他本人确认是否接收。亲卫可以在场观察和表达，但不得代替任何一方完成交接。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'ambient',
      premise: ['二顾未遇已经确认，刘备一行仍在草庐，诸葛均在此居住但尚未进入眼前。'],
      encounter: {
        characterIds: ['zhuge-jun'],
        requiredResponderCharacterIds: ['zhuge-jun'],
      },
      attractorId: 'attractor.act3.liu-bei-letter',
      activation: {
        attractorIds: ['attractor.act3.second-visit-absence'],
        untilAttractorIds: ['attractor.act3.liu-bei-letter'],
      },
    }),
    sceneHook({
      hookId: 'opportunity.act3.letter-return',
      sceneId: 'scene.act3.return-after-second-visit',
      locationId: 'location.act3.return-road',
      tension:
        '二顾仍未见孔明，刘备亲笔留书、沿途人物说法和已经付出的代价必须在继续求贤前被如实区分。',
      stakes: [
        '冒认见闻会破坏知识边界',
        '忽略损耗会让承诺失去可信度',
        '连续不遇正在考验随行人物判断',
      ],
      authorityBoundary:
        '亲卫可以补齐记录、处理职责内损耗、表达赞成或异议；不得冒认递书、见过孔明或替刘备决定第三顾。',
      ownerCharacterId: 'liu-bei',
      isRemediation: false,
      participation: 'player_owned',
      attractorId: 'attractor.act3.decide-third-visit',
      activation: { attractorIds: ['attractor.act3.liu-bei-letter'] },
    }),
  ],
};
