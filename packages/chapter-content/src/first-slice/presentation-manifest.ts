const rewardVariantSelections = [
  { value: 'reward-variant.unnoticed', variantId: 'variant.act4.reward.unnoticed' },
  { value: 'reward-variant.recognized', variantId: 'variant.act4.reward.recognized' },
  {
    value: 'reward-variant.worth-asking-again',
    variantId: 'variant.act4.reward.worth-asking-again',
  },
  {
    value: 'reward-variant.trusted-for-small-task',
    variantId: 'variant.act4.reward.trusted-for-small-task',
  },
  { value: 'reward-variant.repair', variantId: 'variant.act4.reward.repair' },
  { value: 'reward-variant.keep-claim', variantId: 'variant.act4.reward.keep-claim' },
] as const;

const revealVariantSelections = [
  { value: 'reward-variant.unnoticed', variantId: 'variant.act4.reveal.unnoticed' },
  { value: 'reward-variant.recognized', variantId: 'variant.act4.reveal.recognized' },
  {
    value: 'reward-variant.worth-asking-again',
    variantId: 'variant.act4.reveal.worth-asking-again',
  },
  {
    value: 'reward-variant.trusted-for-small-task',
    variantId: 'variant.act4.reveal.trusted-candidate',
  },
  { value: 'reward-variant.repair', variantId: 'variant.act4.reveal.repair' },
  { value: 'reward-variant.keep-claim', variantId: 'variant.act4.reveal.keep-claim' },
] as const;

const materialVariantSelections = [
  { value: 'material.sincere-intent-note', variantId: 'variant.act4.reveal.material-intent' },
  { value: 'material.recent-battle-record', variantId: 'variant.act4.reveal.material-battle' },
  { value: 'material.local-conditions-log', variantId: 'variant.act4.reveal.material-local' },
] as const;

export const FIRST_SLICE_PRESENTATION = {
  schemaVersion: 1,
  freeTextSceneIds: ['scene.act3.unnamed-cultivator'],
  phases: [
    {
      phaseId: 'presentation-phase.act3.authorized-delivery',
      sceneId: 'scene.act3.authorized-delivery',
      conditions: [],
      lineIds: [
        'line.act3.delivery.narration.001',
        'line.act3.delivery.liu-bei.001',
        'line.act3.delivery.liu-bei.002',
        'line.act3.delivery.narration.002',
      ],
      choiceSetIds: ['choice-set.act3.delivery.boundary'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act3.delivery-preparation.material',
      sceneId: 'scene.act3.delivery-preparation',
      conditions: [{ kind: 'fact_absent', factId: 'fact.act3.selected-material' }],
      lineIds: [],
      choiceSetIds: ['choice-set.act3.delivery.material'],
      variantIds: [],
      variantSelectors: [],
    },
    ...[
      ['intent', 'material.sincere-intent-note', 'line.act3.material.liu-bei.intent'],
      ['battle', 'material.recent-battle-record', 'line.act3.material.liu-bei.battle'],
      ['local', 'material.local-conditions-log', 'line.act3.material.liu-bei.local'],
    ].map(([id, materialId, lineId]) => ({
      phaseId: `presentation-phase.act3.delivery-preparation.procedure-${id as string}`,
      sceneId: 'scene.act3.delivery-preparation',
      conditions: [
        { kind: 'fact_equals', factId: 'fact.act3.selected-material', value: materialId },
      ],
      lineIds: [lineId],
      choiceSetIds: ['choice-set.act3.delivery.procedure'],
      variantIds: [],
      variantSelectors: [],
    })),
    {
      phaseId: 'presentation-phase.act3.receipt-only',
      sceneId: 'scene.act3.receipt-only',
      conditions: [],
      lineIds: [
        'line.act3.receipt.narration.001',
        'line.act3.receipt.servant.001',
        'line.act3.receipt.player.001',
        'line.act3.receipt.narration.002',
      ],
      choiceSetIds: ['choice-set.act3.receipt.continue'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act3.encounter.answer',
      sceneId: 'scene.act3.unnamed-cultivator',
      conditions: [{ kind: 'fact_absent', factId: 'fact.act3.confirmed-intent' }],
      lineIds: [
        'line.act3.encounter.narration.001',
        'line.act3.encounter.narration.002',
        'line.act3.encounter.stranger.001',
      ],
      choiceSetIds: ['choice-set.act3.encounter.answer'],
      variantIds: [],
      variantSelectors: [
        {
          factId: 'fact.act3.selected-material',
          source: 'confirmed_fact',
          required: true,
          selections: [
            {
              value: 'material.sincere-intent-note',
              variantId: 'variant.act3.encounter.material-intent',
            },
            {
              value: 'material.recent-battle-record',
              variantId: 'variant.act3.encounter.material-battle',
            },
            {
              value: 'material.local-conditions-log',
              variantId: 'variant.act3.encounter.material-local',
            },
          ],
        },
        {
          factId: 'fact.act3.encounter.overreach',
          source: 'confirmed_fact',
          required: false,
          selections: [{ value: true, variantId: 'variant.act3.encounter.overreach' }],
        },
      ],
    },
    ...[
      [
        'grounded',
        'intent.answer.grounded-observation',
        ['line.act3.encounter.player.grounded', 'line.act3.encounter.stranger.grounded'],
      ],
      [
        'virtue',
        'intent.answer.virtue-affirmation',
        ['line.act3.encounter.player.virtue', 'line.act3.encounter.stranger.virtue'],
      ],
      [
        'bounded',
        'intent.answer.role-bounded',
        ['line.act3.encounter.player.bounded', 'line.act3.encounter.stranger.bounded'],
      ],
    ].map(([id, intentId, lineIds]) => ({
      phaseId: `presentation-phase.act3.encounter.followup-${id as string}`,
      sceneId: 'scene.act3.unnamed-cultivator',
      conditions: [{ kind: 'fact_equals', factId: 'fact.act3.confirmed-intent', value: intentId }],
      lineIds,
      choiceSetIds: ['choice-set.act3.encounter.followup'],
      variantIds: [],
      variantSelectors: [],
    })),
    {
      phaseId: 'presentation-phase.act3.return-report.initial',
      sceneId: 'scene.act3.return-report',
      conditions: [{ kind: 'fact_absent', factId: 'fact.act3.report-mode' }],
      lineIds: ['line.act3.report.narration.001', 'line.act3.report.liu-bei.001'],
      choiceSetIds: ['choice-set.act3.report.mode'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act3.return-report.correction',
      sceneId: 'scene.act3.return-report',
      conditions: [
        { kind: 'fact_equals', factId: 'fact.act3.report-mode', value: 'report-mode.inflated' },
      ],
      lineIds: ['line.act3.report.player.inflated', 'line.act3.report.liu-bei.inflated'],
      choiceSetIds: ['choice-set.act3.report.correction'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act3.slice-checkpoint',
      sceneId: 'scene.act3.slice-checkpoint',
      conditions: [],
      lineIds: ['line.act3.checkpoint.narration.001', 'line.act3.checkpoint.narration.002'],
      choiceSetIds: ['choice-set.act3.checkpoint.continue'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act4.courtyard-wait',
      sceneId: 'scene.act4.courtyard-wait',
      conditions: [],
      lineIds: [
        'line.act4.courtyard.narration.001',
        'line.act4.courtyard.zhang-fei.001',
        'line.act4.courtyard.guan-yu.001',
        'line.act4.courtyard.narration.002',
      ],
      choiceSetIds: ['choice-set.act4.courtyard.action'],
      variantIds: [],
      variantSelectors: [],
    },
    ...[
      [false, 'entry-no-encounter'],
      [true, 'entry-encountered'],
    ].map(([encountered, entryVariant]) => ({
      phaseId: `presentation-phase.act4.identity-reveal.${encountered ? 'encountered' : 'unseen'}`,
      sceneId: 'scene.act4.identity-reveal',
      conditions: [{ kind: 'fact_equals', factId: 'fact.act3.encountered', value: encountered }],
      lineIds: [],
      choiceSetIds: ['choice-set.act4.reveal.continue'],
      variantIds: [`variant.act4.reveal.${entryVariant as string}`],
      variantSelectors: [
        {
          factId: 'fact.act4.reward-variant',
          source: 'confirmed_fact',
          required: true,
          selections: revealVariantSelections,
        },
        {
          factId: 'fact.act3.selected-material',
          source: 'confirmed_fact',
          required: true,
          selections: materialVariantSelections,
        },
      ],
    })),
    {
      phaseId: 'presentation-phase.act4.slice-reward.initial',
      sceneId: 'scene.act4.slice-reward',
      conditions: [{ kind: 'fact_absent', factId: 'fact.act4.sealed-scroll-accepted' }],
      lineIds: [],
      choiceSetIds: [
        'choice-set.act4.reward.accept-scroll',
        'choice-set.act4.reward.repeat-instruction',
      ],
      variantIds: [],
      variantSelectors: [
        {
          factId: 'fact.act4.reward-variant',
          source: 'confirmed_fact',
          required: true,
          selections: rewardVariantSelections,
        },
      ],
    },
    {
      phaseId: 'presentation-phase.act4.slice-reward.repeat',
      sceneId: 'scene.act4.slice-reward',
      conditions: [
        { kind: 'fact_equals', factId: 'fact.act4.sealed-scroll-accepted', value: true },
        { kind: 'fact_absent', factId: 'fact.act4.sealed-scroll-instruction-repeated' },
      ],
      lineIds: ['line.act4.reward.zhuge.f3.002'],
      choiceSetIds: ['choice-set.act4.reward.repeat-instruction'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act4.newye-handover.deliver',
      sceneId: 'scene.act4.newye-handover',
      conditions: [{ kind: 'fact_absent', factId: 'fact.act4.sealed-scroll-delivered' }],
      lineIds: ['line.act4.handover.narration.001'],
      choiceSetIds: ['choice-set.act4.handover.deliver'],
      variantIds: [],
      variantSelectors: [],
    },
    {
      phaseId: 'presentation-phase.act4.newye-handover.complete',
      sceneId: 'scene.act4.newye-handover',
      conditions: [
        { kind: 'fact_equals', factId: 'fact.act4.sealed-scroll-delivered', value: true },
      ],
      lineIds: [
        'line.act4.handover.player.001',
        'line.act4.handover.liu-bei.001',
        'line.act4.handover.narration.002',
      ],
      choiceSetIds: [],
      variantIds: [],
      variantSelectors: [],
    },
  ],
} as const;
