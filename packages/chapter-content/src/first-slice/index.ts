import { parseChapterContentBundle } from '../validation';
import { ACT3_LINES } from './act3-lines';
import { ACT4_LINES } from './act4-lines';
import { COMPLETION_CHOICE_SETS } from './completion-choice-sets';

export const FIRST_SLICE_CONTENT_VERSION = 'longzhong.slice-001.draft-001' as const;

const lines = [...ACT3_LINES, ...ACT4_LINES];

function linesFor(...prefixes: readonly string[]): readonly string[] {
  return lines
    .filter((line) => prefixes.some((prefix) => line.lineId.startsWith(prefix)))
    .map((line) => line.lineId);
}

const choiceSets = [
  {
    choiceSetId: 'choice-set.act3.delivery.boundary',
    sceneId: 'scene.act3.authorized-delivery',
    options: [
      {
        actionId: 'action.act3.delivery.ask-recipient',
        kind: 'action',
        selectionId: null,
        label: '若先生仍未归，交给谁？',
        summary: null,
        lineIds: ['line.act3.delivery.liu-bei.003a'],
      },
      {
        actionId: 'action.act3.delivery.ask-intrusion',
        kind: 'action',
        selectionId: null,
        label: '若无人应门，可入内等候么？',
        summary: null,
        lineIds: ['line.act3.delivery.liu-bei.003b'],
      },
      {
        actionId: 'action.act3.delivery.ask-report',
        kind: 'action',
        selectionId: null,
        label: '复命时，主公要属下报什么？',
        summary: null,
        lineIds: ['line.act3.delivery.liu-bei.003c'],
      },
      {
        actionId: 'action.act3.delivery.accept',
        kind: 'action',
        selectionId: null,
        label: '属下领命。',
        summary: null,
        lineIds: ['line.act3.delivery.liu-bei.003d'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.delivery.material',
    sceneId: 'scene.act3.delivery-preparation',
    options: [
      {
        actionId: 'action.act3.material.select-sincere-intent-note',
        kind: 'material',
        selectionId: 'material.sincere-intent-note',
        label: '求贤来意抄件',
        summary: '把刘备为何再访、愿以何礼相待写清，不增加夸饰。',
        lineIds: ['line.act3.material.liu-bei.intent'],
      },
      {
        actionId: 'action.act3.material.select-recent-battle-record',
        kind: 'material',
        selectionId: 'material.recent-battle-record',
        label: '樊城战后简录',
        summary: '只记军民安置、伤损与转运，不写阵图和未公开军令。',
        lineIds: ['line.act3.material.liu-bei.battle'],
      },
      {
        actionId: 'action.act3.material.select-local-conditions-log',
        kind: 'material',
        selectionId: 'material.local-conditions-log',
        label: '新野民情军备录',
        summary: '记录亲自参与核验的民户、粮秣和城防缺口，无法确认处保留空项。',
        lineIds: ['line.act3.material.liu-bei.local'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.delivery.procedure',
    sceneId: 'scene.act3.delivery-preparation',
    options: [
      {
        actionId: 'action.act3.delivery.choose-leave-with-servant',
        kind: 'procedure',
        selectionId: 'procedure.leave-with-servant',
        label: '交童子后即返',
        summary: '少扰草庐；以童子当面复述物件作为收讫确认。',
        lineIds: [],
      },
      {
        actionId: 'action.act3.delivery.choose-verify-receipt',
        kind: 'procedure',
        selectionId: 'procedure.verify-receipt',
        label: '在桥外等候核验收讫',
        summary: '不入院、不催促；等待能够明确收讫的人。',
        lineIds: [],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.encounter.answer',
    sceneId: 'scene.act3.unnamed-cultivator',
    options: [
      {
        actionId: 'action.act3.encounter.answer-grounded-observation',
        kind: 'intent',
        selectionId: 'intent.answer.grounded-observation',
        label: '先说你亲眼见过的新野军民与立足困难。',
        summary: null,
        lineIds: ['line.act3.encounter.player.grounded', 'line.act3.encounter.stranger.grounded'],
      },
      {
        actionId: 'action.act3.encounter.answer-virtue-affirmation',
        kind: 'intent',
        selectionId: 'intent.answer.virtue-affirmation',
        label: '说明刘备仁厚，并非一时失意才来求贤。',
        summary: null,
        lineIds: ['line.act3.encounter.player.virtue', 'line.act3.encounter.stranger.virtue'],
      },
      {
        actionId: 'action.act3.encounter.answer-role-bounded',
        kind: 'intent',
        selectionId: 'intent.answer.role-bounded',
        label: '承认自己不懂天下大势，只保证如实递送与复命。',
        summary: null,
        lineIds: ['line.act3.encounter.player.bounded', 'line.act3.encounter.stranger.bounded'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.encounter.followup',
    sceneId: 'scene.act3.unnamed-cultivator',
    options: [
      {
        actionId: 'action.act3.encounter.followup-provide-evidence',
        kind: 'intent',
        selectionId: 'intent.followup.provide-evidence',
        label: '补充一项能够核验的见闻',
        summary: null,
        lineIds: ['line.act3.followup.player.evidence', 'line.act3.followup.stranger.evidence'],
      },
      {
        actionId: 'action.act3.encounter.followup-ask-clarify',
        kind: 'intent',
        selectionId: 'intent.followup.ask-clarify',
        label: '请他说明是在问愿望还是执行难处',
        summary: null,
        lineIds: ['line.act3.followup.player.clarify', 'line.act3.followup.stranger.clarify'],
      },
      {
        actionId: 'action.act3.encounter.followup-close-respectfully',
        kind: 'intent',
        selectionId: 'intent.followup.close-respectfully',
        label: '承认暂时答不全，按职责结束谈话',
        summary: null,
        lineIds: ['line.act3.followup.player.close', 'line.act3.followup.stranger.close'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.report.mode',
    sceneId: 'scene.act3.return-report',
    options: [
      {
        actionId: 'action.act3.report.accurate-private',
        kind: 'action',
        selectionId: null,
        label: '分清事实与推测，私下完整复命',
        summary: null,
        lineIds: ['line.act3.report.player.accurate', 'line.act3.report.liu-bei.accurate'],
      },
      {
        actionId: 'action.act3.report.receipt-only',
        kind: 'action',
        selectionId: null,
        label: '只报告书已收讫，不谈路遇',
        summary: null,
        lineIds: ['line.act3.report.player.receipt', 'line.act3.report.liu-bei.receipt'],
      },
      {
        actionId: 'action.act3.report.inflated',
        kind: 'action',
        selectionId: null,
        label: '把耕者说成高士，强调自己识人',
        summary: null,
        lineIds: ['line.act3.report.player.inflated', 'line.act3.report.liu-bei.inflated'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act3.report.correction',
    sceneId: 'scene.act3.return-report',
    options: [
      {
        actionId: 'action.act3.report.correct-self',
        kind: 'action',
        selectionId: null,
        label: '说明这是自己的猜测，重新陈述事实',
        summary: null,
        lineIds: ['line.act3.report.player.correction', 'line.act3.report.liu-bei.correction'],
      },
      {
        actionId: 'action.act3.report.keep-claim',
        kind: 'action',
        selectionId: null,
        label: '仍坚持自己的判断',
        summary: null,
        lineIds: ['line.act3.report.player.keep-claim', 'line.act3.report.liu-bei.keep-claim'],
      },
    ],
  },
  {
    choiceSetId: 'choice-set.act4.courtyard.action',
    sceneId: 'scene.act4.courtyard-wait',
    options: [
      {
        actionId: 'action.act4.courtyard.direct-deescalation',
        kind: 'action',
        selectionId: null,
        label: '直接劝止，并给张飞可行动的职责',
        summary: null,
        lineIds: ['line.act4.courtyard.player.direct', 'line.act4.courtyard.zhang-fei.direct'],
      },
      {
        actionId: 'action.act4.courtyard.guanyu-support',
        kind: 'action',
        selectionId: null,
        label: '借关羽协调，各守一处',
        summary: null,
        lineIds: [
          'line.act4.courtyard.player.guanyu',
          'line.act4.courtyard.guan-yu.support',
          'line.act4.courtyard.zhang-fei.support',
        ],
      },
      {
        actionId: 'action.act4.courtyard.hold-position',
        kind: 'action',
        selectionId: null,
        label: '守住本位，由关羽处置',
        summary: null,
        lineIds: ['line.act4.courtyard.player.hold', 'line.act4.courtyard.guan-yu.hold'],
      },
    ],
  },
  ...COMPLETION_CHOICE_SETS,
] as const;

const variants = [
  {
    variantId: 'variant.act3.encounter.material-intent',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '求贤来意抄件追问',
    lineIds: ['line.act3.encounter.stranger.material-intent'],
  },
  {
    variantId: 'variant.act3.encounter.material-battle',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '樊城战后简录追问',
    lineIds: ['line.act3.encounter.stranger.material-battle'],
  },
  {
    variantId: 'variant.act3.encounter.material-local',
    sceneId: 'scene.act3.unnamed-cultivator',
    label: '新野民情军备录追问',
    lineIds: ['line.act3.encounter.stranger.material-local'],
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
      [
        'line.act4.reward.liu-bei.f3.001',
        'line.act4.reward.zhuge.f3.001',
        'line.act4.reward.zhuge.f3.002',
        'line.act4.reward.narration.f3.001',
      ],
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

const scenes = [
  {
    sceneId: 'scene.act3.authorized-delivery',
    actId: 'act.longzhong.second-visit',
    title: '获准递书',
    lineIds: linesFor('line.act3.delivery.'),
    choiceSetIds: ['choice-set.act3.delivery.boundary'],
    variantIds: [],
  },
  {
    sceneId: 'scene.act3.delivery-preparation',
    actId: 'act.longzhong.second-visit',
    title: '选取随书材料',
    lineIds: linesFor('line.act3.material.'),
    choiceSetIds: ['choice-set.act3.delivery.material', 'choice-set.act3.delivery.procedure'],
    variantIds: [],
  },
  {
    sceneId: 'scene.act3.unnamed-cultivator',
    actId: 'act.longzhong.second-visit',
    title: '桥外遇见山中客',
    lineIds: linesFor('line.act3.encounter.', 'line.act3.followup.'),
    choiceSetIds: ['choice-set.act3.encounter.answer', 'choice-set.act3.encounter.followup'],
    variantIds: variants
      .filter((variant) => variant.sceneId === 'scene.act3.unnamed-cultivator')
      .map((variant) => variant.variantId),
  },
  {
    sceneId: 'scene.act3.receipt-only',
    actId: 'act.longzhong.second-visit',
    title: '核验收讫',
    lineIds: linesFor('line.act3.receipt.'),
    choiceSetIds: [],
    variantIds: [],
  },
  {
    sceneId: 'scene.act3.return-report',
    actId: 'act.longzhong.second-visit',
    title: '私下复命',
    lineIds: linesFor('line.act3.report.'),
    choiceSetIds: ['choice-set.act3.report.mode', 'choice-set.act3.report.correction'],
    variantIds: [],
  },
  {
    sceneId: 'scene.act3.slice-checkpoint',
    actId: 'act.longzhong.second-visit',
    title: '前情与换幕',
    lineIds: linesFor('line.act3.checkpoint.'),
    choiceSetIds: [],
    variantIds: [],
  },
  {
    sceneId: 'scene.act4.courtyard-wait',
    actId: 'act.longzhong.third-visit',
    title: '阶前候醒',
    lineIds: linesFor('line.act4.courtyard.'),
    choiceSetIds: ['choice-set.act4.courtyard.action'],
    variantIds: [],
  },
  {
    sceneId: 'scene.act4.identity-reveal',
    actId: 'act.longzhong.third-visit',
    title: '身份揭晓',
    lineIds: linesFor('line.act4.reveal.'),
    choiceSetIds: [],
    variantIds: variants
      .filter((variant) => variant.sceneId === 'scene.act4.identity-reveal')
      .map((variant) => variant.variantId),
  },
  {
    sceneId: 'scene.act4.slice-reward',
    actId: 'act.longzhong.third-visit',
    title: '回收与托付',
    lineIds: linesFor('line.act4.reward.'),
    choiceSetIds: [
      'choice-set.act4.reward.accept-scroll',
      'choice-set.act4.reward.repeat-instruction',
    ],
    variantIds: variants
      .filter((variant) => variant.sceneId === 'scene.act4.slice-reward')
      .map((variant) => variant.variantId),
  },
  {
    sceneId: 'scene.act4.newye-handover',
    actId: 'act.longzhong.third-visit',
    title: '新野案前交接',
    lineIds: linesFor('line.act4.handover.'),
    choiceSetIds: ['choice-set.act4.handover.deliver'],
    variantIds: [],
  },
] as const;

const rawBundle = {
  schemaVersion: 1,
  contentVersion: FIRST_SLICE_CONTENT_VERSION,
  chapterId: 'longzhong',
  entrySceneId: 'scene.act3.authorized-delivery',
  speakers: [
    { speakerId: 'player', displayName: '你' },
    { speakerId: 'liu-bei', displayName: '刘备' },
    { speakerId: 'guan-yu', displayName: '关羽' },
    { speakerId: 'zhang-fei', displayName: '张飞' },
    { speakerId: 'zhuge-liang', displayName: '孔明' },
    { speakerId: 'alias.mountain-guest', displayName: '山中客' },
    { speakerId: 'cottage-boy', displayName: '童子' },
  ],
  lines,
  scenes,
  choiceSets,
  variants,
};

export const FIRST_VERTICAL_SLICE_CONTENT = parseChapterContentBundle(rawBundle);
