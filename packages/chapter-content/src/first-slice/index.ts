import { parseChapterContentBundle } from '../validation';
import { FIRST_SLICE_AI_CONTEXT } from './ai-context';
import { FIRST_SLICE_CHOICE_SETS } from './choice-sets';
import { FIRST_SLICE_LINES } from './lines';
import { FIRST_SLICE_PRESENTATION } from './presentation-manifest';
import { FIRST_SLICE_VARIANTS } from './variants';

export const FIRST_SLICE_CONTENT_VERSION = 'draft-005';

function lineIdsFor(...prefixes: readonly string[]) {
  return FIRST_SLICE_LINES.filter((line) =>
    prefixes.some((prefix) => line.lineId.startsWith(prefix)),
  ).map((line) => line.lineId);
}

const rawBundle = {
  schemaVersion: 5,
  contentVersion: FIRST_SLICE_CONTENT_VERSION,
  chapterId: 'longzhong',
  entrySceneId: 'scene.act4.memory-awakening',
  speakers: [
    {
      speakerId: 'player',
      displayName: '我',
      aiPersona: '玩家本人，不由NPC模型代演。',
      speechStyle: '不得生成玩家台词。',
    },
    {
      speakerId: 'liu-bei',
      displayName: '刘备',
      aiPersona: '第三顾时的刘备，礼贤克制，已两访不遇仍坚持以诚相请。',
      speechStyle: '语气温厚坚定，句子简洁，不以君主姿态压迫随行者。',
    },
    {
      speakerId: 'zhang-fei',
      displayName: '张飞',
      aiPersona: '第三顾时的张飞，直烈、护兄、重军令，也会认真分辨一个人是否说到做到。',
      speechStyle: '说话直接有力但不粗俗滑稽；可以质问和追问，不泄露隐藏规则或未来史实。',
    },
    {
      speakerId: 'guan-yu',
      displayName: '关羽',
      aiPersona: '第三顾时的关羽，守礼持重，明确劝止张飞惊扰草庐。',
      speechStyle: '言语简洁稳重，不夸张，不替玩家作决定。',
    },
    {
      speakerId: 'servant-boy',
      displayName: '童子',
      aiPersona: '草庐童子，只传达自己亲见的起居与通报。',
      speechStyle: '朴素简短，不补充未亲见的事实。',
    },
    {
      speakerId: 'zhuge-liang',
      displayName: '诸葛亮',
      aiPersona: '隆中隐居时期的诸葛亮，沉着清醒，对天下形势有完整判断。',
      speechStyle: '言辞清楚克制；不得向不在私谈现场的玩家补授隆中对细节。',
    },
  ],
  lines: FIRST_SLICE_LINES,
  scenes: [
    {
      sceneId: 'scene.act4.memory-awakening',
      actId: 'act.longzhong.third-visit',
      title: '陌生记忆中醒来',
      lineIds: lineIdsFor('line.act4.awakening.'),
      choiceSetIds: ['choice-set.act4.awakening.enter'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.third-visit-approach',
      actId: 'act.longzhong.third-visit',
      title: '随队前往隆中',
      lineIds: lineIdsFor('line.act4.approach.', 'line.act4.context.'),
      choiceSetIds: ['choice-set.act4.approach.interactions'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.outer-order',
      actId: 'act.longzhong.third-visit',
      title: '留在外侧候命',
      lineIds: lineIdsFor('line.act4.order.'),
      choiceSetIds: ['choice-set.act4.outer-order.accept'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.zhangfei-question',
      actId: 'act.longzhong.third-visit',
      title: '张飞问你',
      lineIds: lineIdsFor('line.act4.question.'),
      choiceSetIds: ['choice-set.act4.zhangfei.response'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.gate-duty',
      actId: 'act.longzhong.third-visit',
      title: '把话落到行动',
      lineIds: lineIdsFor('line.act4.duty.'),
      choiceSetIds: ['choice-set.act4.duty.select'],
      variantIds: [],
    },
    {
      sceneId: 'scene.act4.gate-incident',
      actId: 'act.longzhong.third-visit',
      title: '外侧小状况',
      lineIds: lineIdsFor('line.act4.incident.'),
      choiceSetIds: [
        'choice-set.act4.incident.quiet',
        'choice-set.act4.incident.perimeter',
        'choice-set.act4.incident.hold',
        'choice-set.act4.incident.free',
      ],
      variantIds: [
        'variant.act4.incident.quiet',
        'variant.act4.incident.perimeter',
        'variant.act4.incident.hold',
        'variant.act4.incident.free',
      ],
    },
    {
      sceneId: 'scene.act4.kongming-awakens',
      actId: 'act.longzhong.third-visit',
      title: '孔明自然醒来',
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
      title: '史页之外',
      lineIds: lineIdsFor('line.act4.departure.'),
      choiceSetIds: [],
      variantIds: [
        'variant.act4.departure.reliable',
        'variant.act4.departure.steady',
        'variant.act4.departure.repairing',
        'variant.act4.departure.wary',
      ],
    },
  ],
  choiceSets: FIRST_SLICE_CHOICE_SETS,
  variants: FIRST_SLICE_VARIANTS,
  presentation: FIRST_SLICE_PRESENTATION,
  aiContext: FIRST_SLICE_AI_CONTEXT,
  playerContext: {
    chapterSummary: {
      title: '史页之外',
      subtitle: '第四幕 · 三顾隆中',
      premise:
        '从后世记忆中醒来，眼下已是刘备帐下一名没有留名的亲卫。历史会记住孔明出山；人物只会记住真正说过和做过的事。',
      startLabel: '在山道上醒来',
    },
    roleDisplays: [{ roleId: 'role.time-displaced-household-guard', label: '没有留名的刘备亲卫' }],
    dutyDisplays: [
      {
        dutyId: 'duty.routine-retinue',
        label: '随队候命',
        summary: '随刘备一行照看人马，在自己的位置上观察和行动。',
      },
      {
        dutyId: 'duty.third-visit-outer-duty',
        label: '照看外侧人马',
        summary: '约束随从声息、照看马匹与外围，不靠近草堂私谈。',
      },
      {
        dutyId: 'duty.return-escort-rear-order',
        label: '回程后队秩序',
        summary: '同张飞看住后队，避免随从踩田扰民。',
      },
      {
        dutyId: 'duty.return-escort-route-watch',
        label: '回程通路照看',
        summary: '提前检查山路与马匹，保证队伍安全回程。',
      },
      {
        dutyId: 'duty.return-escort-close-post',
        label: '回程近身位置',
        summary: '守住队伍近侧，不让无关人等靠近。',
      },
    ],
    matterDisplays: [
      {
        matterId: 'matter.zhangfei.future-origin-claim',
        label: '一个尚未被相信的说法',
        summary: '张飞听过你声称来自后世；只有未来出现真实证据，才可能改变他的判断。',
      },
    ],
    historyEntries: [
      {
        historyEntryId: 'history-entry.third-visit.departure',
        title: '第三顾启程',
        recordedText: '刘备择吉斋戒，带关羽、张飞与从者第三次前往隆中。',
        playerMarginText: '我在山道上醒来，发现自己已经是同行亲卫。',
        unlockedByFactId: 'fact.act4.third-visit-started',
      },
      {
        historyEntryId: 'history-entry.third-visit.waiting',
        title: '关羽劝住张飞',
        recordedText: '张飞欲往屋后放火，被关羽再三劝住；草庐无火，刘备继续等候。',
        playerMarginText: '我留在外侧照看人马，随后直接面对张飞的质问。',
        unlockedByFactId: 'fact.act4.no-fire',
      },
      {
        historyEntryId: 'history-entry.third-visit.awakening',
        title: '孔明自然醒来',
        recordedText: '刘备又候一时辰，孔明自然醒来、整衣出迎。',
        playerMarginText: '在等待中，我完成了自己选择的外侧职责。',
        unlockedByFactId: 'fact.act4.kongming-awoke-naturally',
      },
      {
        historyEntryId: 'history-entry.third-visit.service',
        title: '孔明出山',
        recordedText: '刘备与孔明屏人定策，再请出山；孔明应允。',
        playerMarginText: '草堂重开后，张飞回收了我说过的话与做过的事。',
        unlockedByFactId: 'fact.act4.kongming-agreed-to-serve',
      },
    ],
    recap: {
      sceneId: 'scene.act4.third-visit-approach',
      availableWhenFactId: 'fact.player.awoke-in-history',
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
              lineIds: ['line.act4.context.intent-duty'],
            },
            {
              value: 'intent.zhangfei.reserve-judgment',
              lineIds: ['line.act4.context.intent-reserve'],
            },
            {
              value: 'intent.zhangfei.echo-impatience',
              lineIds: ['line.act4.context.intent-echo'],
            },
            {
              value: 'intent.zhangfei.remain-silent',
              lineIds: ['line.act4.context.intent-silence'],
            },
            {
              value: 'intent.zhangfei.claim-future-origin',
              lineIds: ['line.act4.context.intent-future'],
            },
            {
              value: 'intent.zhangfei.ask-worth-waiting',
              lineIds: ['line.act4.context.intent-ask'],
            },
            {
              value: 'intent.zhangfei.free-expression',
              lineIds: ['line.act4.context.intent-free'],
            },
          ],
        },
        {
          factId: 'fact.act4.gate-duty-action',
          source: 'player_knowledge',
          absentLineIds: ['line.act4.context.duty-pending'],
          selections: [
            { value: 'gate-duty.keep-followers-quiet', lineIds: ['line.act4.context.duty-quiet'] },
            {
              value: 'gate-duty.check-horses-and-perimeter',
              lineIds: ['line.act4.context.duty-perimeter'],
            },
            { value: 'gate-duty.hold-position', lineIds: ['line.act4.context.duty-hold'] },
            { value: 'gate-duty.player-described', lineIds: ['line.act4.context.duty-free'] },
          ],
        },
      ],
      trailingLineIds: ['line.act4.context.trailing'],
    },
  },
};

export const FIRST_VERTICAL_SLICE_CONTENT = parseChapterContentBundle(rawBundle);
