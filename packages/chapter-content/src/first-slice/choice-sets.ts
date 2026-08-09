export const FIRST_SLICE_CHOICE_SETS = [
  {
    choiceSetId: 'choice-set.act4.approach.gate-duty',
    sceneId: 'scene.act4.third-visit-approach',
    options: [
      {
        actionId: 'action.act4.approach.take-gate-duty',
        kind: 'action',
        selectionId: null,
        label: '领命，在门首当值',
        summary: '看好马匹、随从与外围声息。',
        lineIds: ['line.act4.approach.player.001'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.zhangfei.intent',
    sceneId: 'scene.act4.gate-watch',
    options: [
      {
        actionId: 'action.act4.zhangfei.confirm-order',
        kind: 'intent',
        selectionId: 'intent.zhangfei.restate-lord-order',
        label: '承认他的憋屈，但主公既命等候，先守令',
        summary: '我明白三将军是替主公不平，但主公既命等候，我们便先守令。',
        lineIds: ['line.act4.gate.player.order', 'line.act4.gate.zhang-fei.order'],
      },
      {
        actionId: 'action.act4.zhangfei.confirm-guard-duty',
        kind: 'intent',
        selectionId: 'intent.zhangfei.redirect-to-guard-duty',
        label: '不争孔明名实，先把外围与马匹看住',
        summary: '不争先生名实，先把外围、马匹和随从看住，别让主公再分心。',
        lineIds: ['line.act4.gate.player.guard-duty', 'line.act4.gate.zhang-fei.guard-duty'],
      },
      {
        actionId: 'action.act4.zhangfei.confirm-reserve-judgment',
        kind: 'intent',
        selectionId: 'intent.zhangfei.reserve-judgment',
        label: '没有亲见，不先断孔明名实',
        summary: '我没亲见孔明，不敢断他的本事；眼下只守好门首。',
        lineIds: ['line.act4.gate.player.reserve', 'line.act4.gate.zhang-fei.reserve'],
      },
      {
        actionId: 'action.act4.zhangfei.confirm-echo-impatience',
        kind: 'intent',
        selectionId: 'intent.zhangfei.echo-impatience',
        label: '直说我也觉得主公不必再等',
        summary: '我也觉得主公不必再等，愿把这份不满直说出来。',
        lineIds: ['line.act4.gate.player.echo', 'line.act4.gate.zhang-fei.echo'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.gate.duty',
    sceneId: 'scene.act4.gate-duty',
    options: [
      {
        actionId: 'action.act4.gate.keep-followers-quiet',
        kind: 'action',
        selectionId: null,
        label: '逐一约束随从，留出安静门道',
        summary: '不靠喝骂，让门前保持安静。',
        lineIds: ['line.act4.duty.player.quiet', 'line.act4.duty.zhang-fei.quiet'],
      },
      {
        actionId: 'action.act4.gate.check-horses-and-perimeter',
        kind: 'action',
        selectionId: null,
        label: '检查马匹、山口与回程通路',
        summary: '只看亲卫该看的外围，不追查孔明行踪。',
        lineIds: ['line.act4.duty.player.perimeter', 'line.act4.duty.zhang-fei.perimeter'],
      },
      {
        actionId: 'action.act4.gate.hold-position',
        kind: 'action',
        selectionId: null,
        label: '守住门首，不再议论草堂主人',
        summary: '没有传唤便不探、不问，也不替主人下断语。',
        lineIds: ['line.act4.duty.player.hold', 'line.act4.duty.zhang-fei.hold'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.wait.awakening',
    sceneId: 'scene.act4.kongming-awakens',
    options: [
      {
        actionId: 'action.act4.wait.continue-to-awakening',
        kind: 'action',
        selectionId: null,
        label: '继续守在门外',
        summary: '不把现实玩家看到的过场写成角色亲历。',
        lineIds: [],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.counsel.departure',
    sceneId: 'scene.act4.private-counsel',
    options: [
      {
        actionId: 'action.act4.counsel.continue-to-departure',
        kind: 'action',
        selectionId: null,
        label: '候到草堂重新开门',
        summary: '关张入拜，准备次日同归新野。',
        lineIds: [],
      },
    ],
  },
] as const;
