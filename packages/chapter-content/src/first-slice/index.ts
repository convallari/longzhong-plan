import { parseChapterContentBundle } from '../validation';
import { FIRST_SLICE_CHOICE_SETS } from './choice-sets';
import { FIRST_SLICE_LINES } from './lines';
import { FIRST_SLICE_PRESENTATION } from './presentation-manifest';
import { FIRST_SLICE_VARIANTS } from './variants';

export const FIRST_SLICE_CONTENT_VERSION = 'draft-003';

function lineIdsFor(...prefixes: readonly string[]) {
  return FIRST_SLICE_LINES.filter((line) =>
    prefixes.some((prefix) => line.lineId.startsWith(prefix)),
  ).map((line) => line.lineId);
}

const rawBundle = {
  schemaVersion: 2,
  contentVersion: FIRST_SLICE_CONTENT_VERSION,
  chapterId: 'longzhong',
  entrySceneId: 'scene.act4.third-visit-approach',
  speakers: [
    { speakerId: 'player', displayName: '亲卫' },
    { speakerId: 'liu-bei', displayName: '刘备' },
    { speakerId: 'zhang-fei', displayName: '张飞' },
    { speakerId: 'zhuge-liang', displayName: '诸葛亮' },
  ],
  lines: FIRST_SLICE_LINES,
  scenes: [
    {
      sceneId: 'scene.act4.third-visit-approach',
      actId: 'act.longzhong.third-visit',
      title: '新春第三顾',
      lineIds: lineIdsFor('line.act4.approach.', 'line.act4.context.'),
      choiceSetIds: ['choice-set.act4.approach.gate-duty'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.gate-watch',
      actId: 'act.longzhong.third-visit',
      title: '门首候见',
      lineIds: lineIdsFor('line.act4.gate.'),
      choiceSetIds: ['choice-set.act4.zhangfei.intent'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.gate-duty',
      actId: 'act.longzhong.third-visit',
      title: '把话落到行动',
      lineIds: lineIdsFor('line.act4.duty.'),
      choiceSetIds: ['choice-set.act4.gate.duty'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.kongming-awakens',
      actId: 'act.longzhong.third-visit',
      title: '一时辰后',
      lineIds: lineIdsFor('line.act4.awakens.'),
      choiceSetIds: ['choice-set.act4.wait.awakening'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.private-counsel',
      actId: 'act.longzhong.third-visit',
      title: '隆中定策',
      lineIds: lineIdsFor('line.act4.counsel.'),
      choiceSetIds: ['choice-set.act4.counsel.departure'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.departure-echo',
      actId: 'act.longzhong.third-visit',
      title: '孔明出山',
      lineIds: lineIdsFor('line.act4.departure.'),
      choiceSetIds: [],
      variantIds: [
        'variant.act4.departure.reliable',
        'variant.act4.departure.steady',
        'variant.act4.departure.repairing',
      ],
    },
  ],
  choiceSets: FIRST_SLICE_CHOICE_SETS,
  variants: FIRST_SLICE_VARIANTS,
  presentation: FIRST_SLICE_PRESENTATION,
  playerContext: {
    roleDisplays: [{ roleId: 'role.liu-bei-household-guard', label: '刘备帐下亲卫' }],
    dutyDisplays: [
      {
        dutyId: 'duty.routine-guard',
        label: '随行护卫',
        summary: '随侍刘备，护卫、传令并在职责范围内观察和行动。',
      },
      {
        dutyId: 'duty.third-visit-gate-watch',
        label: '门首当值',
        summary: '看好马匹、随从与外围声息，不擅入草堂。',
      },
      {
        dutyId: 'duty.return-escort-rear-watch',
        label: '回程后队',
        summary: '随张飞看住回程后队，避免随从踩田扰民；尚未履行。',
      },
    ],
    recap: {
      sceneId: 'scene.act4.third-visit-approach',
      availableWhenFactId: 'fact.act4.third-visit-started',
      leadingLineIds: ['line.act4.context.leading'],
      selectors: [
        {
          factId: 'fact.act4.confirmed-zhangfei-intent',
          source: 'player_knowledge',
          absentLineIds: ['line.act4.context.intent-unknown'],
          selections: [
            {
              value: 'intent.zhangfei.restate-lord-order',
              lineIds: ['line.act4.context.intent-order'],
            },
            {
              value: 'intent.zhangfei.redirect-to-guard-duty',
              lineIds: ['line.act4.context.intent-guard'],
            },
            {
              value: 'intent.zhangfei.reserve-judgment',
              lineIds: ['line.act4.context.intent-reserve'],
            },
            {
              value: 'intent.zhangfei.echo-impatience',
              lineIds: ['line.act4.context.intent-echo'],
            },
          ],
        },
        {
          factId: 'fact.act4.gate-duty-action',
          source: 'player_knowledge',
          absentLineIds: ['line.act4.context.duty-pending'],
          selections: [
            {
              value: 'gate-duty.keep-followers-quiet',
              lineIds: ['line.act4.context.duty-quiet'],
            },
            {
              value: 'gate-duty.check-horses-and-perimeter',
              lineIds: ['line.act4.context.duty-perimeter'],
            },
            {
              value: 'gate-duty.hold-position',
              lineIds: ['line.act4.context.duty-hold'],
            },
          ],
        },
      ],
      trailingLineIds: ['line.act4.context.trailing'],
    },
  },
};

export const FIRST_VERTICAL_SLICE_CONTENT = parseChapterContentBundle(rawBundle);
