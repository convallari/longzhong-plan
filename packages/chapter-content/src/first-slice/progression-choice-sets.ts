export const PROGRESSION_CHOICE_SETS = [
  {
    choiceSetId: 'choice-set.act3.receipt.continue',
    sceneId: 'scene.act3.receipt-only',
    options: [
      {
        actionId: 'action.act3.receipt.continue-to-report',
        kind: 'action',
        selectionId: null,
        label: '回营复命',
        summary: '带着童子的收讫确认返回刘备暂歇处。',
        lineIds: [],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.checkpoint.continue',
    sceneId: 'scene.act3.slice-checkpoint',
    options: [
      {
        actionId: 'action.act3.checkpoint.continue-to-third-visit',
        kind: 'action',
        selectionId: null,
        label: '随主公再往隆中',
        summary: '从已经记录的前情继续第三顾。',
        lineIds: [],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.reveal.continue',
    sceneId: 'scene.act4.identity-reveal',
    options: [
      {
        actionId: 'action.act4.reveal.continue-to-reward',
        kind: 'action',
        selectionId: null,
        label: '候在门外',
        summary: '不越过职责，只听见偶尔传出的几句话。',
        lineIds: [
          'line.act4.reveal.narration.counsel-begins',
          'line.act4.reveal.zhuge.fragment-cao',
          'line.act4.reveal.zhuge.fragment-sun',
          'line.act4.reveal.narration.counsel-ends',
        ],
      },
    ],
  },
] as const;
