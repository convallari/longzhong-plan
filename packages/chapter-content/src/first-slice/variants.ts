export const FIRST_SLICE_VARIANTS = [
  {
    variantId: 'variant.act3.encounter.material-intent',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '求贤来意抄件追问',
    lineIds: ['line.act3.encounter.stranger.material-intent', 'line.act3.encounter.player.prompt'],
  },
  {
    variantId: 'variant.act3.encounter.material-battle',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '樊城战后简录追问',
    lineIds: ['line.act3.encounter.stranger.material-battle', 'line.act3.encounter.player.prompt'],
  },
  {
    variantId: 'variant.act3.encounter.material-local',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '新野民情军备录追问',
    lineIds: ['line.act3.encounter.stranger.material-local', 'line.act3.encounter.player.prompt'],
  },
  {
    variantId: 'variant.act3.encounter.overreach',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '自由输入越过身份边界',
    lineIds: ['line.act3.encounter.stranger.overreach'],
  },
  {
    variantId: 'variant.act4.reveal.entry-encountered',
    sceneId: 'scene.act4.identity-reveal',
    label: '曾在桥外相见',
    lineIds: ['line.act4.reveal.narration.001', 'line.act4.reveal.player.thought'],
  },
  {
    variantId: 'variant.act4.reveal.entry-no-encounter',
    sceneId: 'scene.act4.identity-reveal',
    label: '此前未相见',
    lineIds: ['line.act4.reveal.narration.no-encounter'],
  },
  ...[
    ['unnoticed', '无相见回收', ['line.act4.reveal.zhuge.f0']],
    ['recognized', '被认出', ['line.act4.reveal.zhuge.f1']],
    ['worth-asking-again', '值得再问', ['line.act4.reveal.zhuge.f2']],
    ['trusted-candidate', '可托小事候选', ['line.act4.reveal.zhuge.f3']],
    [
      'repair',
      '夸大后的补救',
      ['line.act4.reveal.liu-bei.repair-source', 'line.act4.reveal.zhuge.repair'],
    ],
    [
      'keep-claim',
      '夸大后坚持推断',
      ['line.act4.reveal.liu-bei.keep-claim-source', 'line.act4.reveal.zhuge.keep-claim'],
    ],
  ].map(([id, label, lineIds]) => ({
    variantId: `variant.act4.reveal.${id as string}`,
    sceneId: 'scene.act4.identity-reveal',
    label,
    lineIds,
  })),
  ...[
    [
      'material-intent',
      '来意抄件执行问答',
      [
        'line.act4.reveal.zhuge.question-intent',
        'line.act4.reveal.player.answer-intent',
        'line.act4.reveal.zhuge.response-intent',
      ],
    ],
    [
      'material-battle',
      '战后简录执行问答',
      [
        'line.act4.reveal.zhuge.question-battle',
        'line.act4.reveal.player.answer-battle',
        'line.act4.reveal.zhuge.response-battle',
      ],
    ],
    [
      'material-local',
      '民情军备录执行问答',
      [
        'line.act4.reveal.zhuge.question-local',
        'line.act4.reveal.player.answer-local',
        'line.act4.reveal.zhuge.response-local',
      ],
    ],
  ].map(([id, label, lineIds]) => ({
    variantId: `variant.act4.reveal.${id as string}`,
    sceneId: 'scene.act4.identity-reveal',
    label,
    lineIds,
  })),
  ...[
    ['unnoticed', '完整履职', ['line.act4.reward.liu-bei.f0', 'line.act4.reward.narration.f0']],
    ['recognized', '被认出', ['line.act4.reward.zhuge.f1', 'line.act4.reward.narration.f1']],
    [
      'worth-asking-again',
      '值得再问',
      ['line.act4.reward.zhuge.f2', 'line.act4.reward.narration.f2'],
    ],
    [
      'trusted-for-small-task',
      '可托小事',
      ['line.act4.reward.liu-bei.f3.001', 'line.act4.reward.zhuge.f3.001'],
    ],
    [
      'repair',
      '补救上限',
      [
        'line.act4.reward.liu-bei.repair',
        'line.act4.reward.zhuge.f2',
        'line.act4.reward.narration.f2',
      ],
    ],
    [
      'keep-claim',
      '坚持推断上限',
      ['line.act4.reward.zhuge.keep-claim', 'line.act4.reward.narration.keep-claim'],
    ],
  ].map(([id, label, lineIds]) => ({
    variantId: `variant.act4.reward.${id as string}`,
    sceneId: 'scene.act4.slice-reward',
    label,
    lineIds,
  })),
] as const;
