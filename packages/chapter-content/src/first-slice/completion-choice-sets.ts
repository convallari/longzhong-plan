export const COMPLETION_CHOICE_SETS = [
  {
    choiceSetId: 'choice-set.act4.reward.accept-scroll',
    sceneId: 'scene.act4.slice-reward',
    options: [
      {
        actionId: 'action.act4.reward.accept-sealed-scroll',
        kind: 'action',
        selectionId: null,
        label: '接过封缄手卷',
        summary: '接卷后仍需复述要求，并在新野完成交接。',
        lineIds: [],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.reward.repeat-instruction',
    sceneId: 'scene.act4.slice-reward',
    options: [
      {
        actionId: 'action.act4.reward.repeat-sealed-scroll-instruction',
        kind: 'action',
        selectionId: null,
        label: '复述手卷保管要求',
        summary: null,
        lineIds: [
          'line.act4.reward.player.repeat',
          'line.act4.reward.zhuge.f3.003',
          'line.act4.reward.narration.f3.001',
        ],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.handover.deliver',
    sceneId: 'scene.act4.newye-handover',
    options: [
      {
        actionId: 'action.act4.handover.deliver-sealed-scroll',
        kind: 'action',
        selectionId: null,
        label: '在案前交出封缄手卷',
        summary: null,
        lineIds: [
          'line.act4.handover.player.001',
          'line.act4.handover.liu-bei.001',
          'line.act4.handover.narration.002',
        ],
      },
    ],
  },
] as const;
