function display(factId: string, selections: readonly { value: unknown; statement: string }[]) {
  return { factId, kind: 'selection', selections };
}

function playerText(factId: string, prefix: string) {
  return { factId, kind: 'player_text', prefix };
}

export const FIRST_SLICE_AI_CONTEXT = {
  factDisplays: [
    display('fact.act4.third-visit-started', [
      { value: true, statement: '刘备一行正在第三次前往隆中拜访孔明。' },
    ]),
    playerText('fact.act4.player-approach-text', '这名亲卫在山路上的原话是：'),
    display('fact.act4.asked-why-third-visit', [
      { value: true, statement: '这名亲卫问过刘备为何仍要亲自第三顾。' },
    ]),
    display('fact.act4.outer-order-accepted', [
      { value: true, statement: '这名亲卫已经领受照看外侧人马与随从的命令。' },
    ]),
    display('fact.act4.fire-threat-restrained-by-guanyu', [
      { value: true, statement: '张飞说过要往屋后放火，已被关羽再三劝住。' },
    ]),
    display('fact.act4.no-fire', [{ value: true, statement: '草庐没有起火。' }]),
    display('fact.act4.confirmed-zhangfei-intent', [
      {
        value: 'intent.zhangfei.restate-lord-order',
        statement: '这名亲卫回应：理解张飞的不平，但眼下应先守刘备之令。',
      },
      {
        value: 'intent.zhangfei.redirect-to-guard-duty',
        statement: '这名亲卫回应：不空谈孔明名实，先把人马、外围和随从看稳。',
      },
      {
        value: 'intent.zhangfei.reserve-judgment',
        statement: '这名亲卫回应：没有亲见孔明，不先断其名实，只做眼前职责。',
      },
      {
        value: 'intent.zhangfei.echo-impatience',
        statement: '这名亲卫附和张飞，认为刘备不必再等。',
      },
      {
        value: 'intent.zhangfei.remain-silent',
        statement: '面对张飞的质问，这名亲卫明确选择了沉默。',
      },
      {
        value: 'intent.zhangfei.claim-future-origin',
        statement: '这名亲卫声称自己来自很久以后，知道这次等待会改变天下。',
      },
      {
        value: 'intent.zhangfei.ask-worth-waiting',
        statement: '这名亲卫反问张飞：这样的等待是否值得。',
      },
      {
        value: 'intent.zhangfei.free-expression',
        statement: '这名亲卫没有套用现成说法，而是直接说出了自己的意思。',
      },
    ]),
    display('fact.player.claimed-future-origin', [
      { value: true, statement: '这名亲卫自称来自后世；此说法尚无证据。' },
    ]),
    display('fact.act4.player-asked-worth-waiting', [
      { value: true, statement: '这名亲卫问过张飞此次等待是否值得。' },
    ]),
    playerText('fact.act4.player-zhangfei-text', '这名亲卫刚才原话是：'),
    display('fact.act4.gate-duty-action', [
      {
        value: 'gate-duty.keep-followers-quiet',
        statement: '这名亲卫选择约束随从声息。',
      },
      {
        value: 'gate-duty.check-horses-and-perimeter',
        statement: '这名亲卫选择检查马匹、外围和回程通路。',
      },
      { value: 'gate-duty.hold-position', statement: '这名亲卫选择守位不探。' },
      { value: 'gate-duty.player-described', statement: '这名亲卫主动说出了自己的外侧做法。' },
    ]),
    playerText('fact.act4.player-duty-text', '这名亲卫描述的外侧行动是：'),
    display('fact.act4.gate-incident', [
      {
        value: 'gate-incident.restless-followers',
        statement: '外侧有两名从者因歇脚位置起了争执。',
      },
      { value: 'gate-incident.startled-horse', statement: '外侧有一匹马受惊踩向湿滑路沿。' },
      {
        value: 'gate-incident.curious-servant',
        statement: '一名好奇的从者试图靠近草堂听动静。',
      },
      {
        value: 'gate-incident.responsive-outer-disturbance',
        statement: '这名亲卫的行动让外侧出现了一处需要继续处理的现场变化。',
      },
    ]),
    display('fact.act4.gate-incident-method', [
      {
        value: 'incident-method.calm-by-hand',
        statement: '这名亲卫当面说清轮换，平息了随从争执。',
      },
      {
        value: 'incident-method.split-followers',
        statement: '这名亲卫把随从分组安排事务，使争执散开。',
      },
      {
        value: 'incident-method.lead-restless-horse',
        statement: '这名亲卫贴近马颈、放松缰绳，把受惊的马牵回平地。',
      },
      {
        value: 'incident-method.check-trail',
        statement: '这名亲卫先疏开旁人，再清理落枝并检查路沿。',
      },
      {
        value: 'incident-method.stop-curious-servant',
        statement: '这名亲卫及时叫回试图靠近草堂的从者。',
      },
      {
        value: 'incident-method.reposition-silently',
        statement: '这名亲卫安静调整人马位置，让门前自然空出距离。',
      },
      {
        value: 'incident-method.player-described',
        statement: '这名亲卫按自己描述的办法收住了外侧变化。',
      },
    ]),
    playerText('fact.act4.player-incident-text', '这名亲卫处理现场时的原话是：'),
    display('fact.act4.gate-duty-completed', [
      { value: true, statement: '这名亲卫已经完成自己选择的外侧职责。' },
    ]),
    display('fact.act4.zhangfei-memory-echoed', [
      { value: true, statement: '张飞已经当面回收过这名亲卫此前的言行。' },
    ]),
  ],
  memoryDisplays: [
    {
      semanticId: 'memory-semantic.liu-bei-heard-third-visit-question',
      summary: '记得这名亲卫在山路上认真问过第三顾的缘由。',
    },
    {
      semanticId: 'memory-semantic.liu-bei-heard-player-on-road',
      summary: '记得这名亲卫在往隆中的山路上主动说过一句话。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-restrained-at-cottage',
      summary: '记得自己在草庐门内说过放火，随后被关羽再三劝住并回到外侧。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-heard-player-response',
      summary: '记得这名亲卫面对质问给过明确回应。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-heard-player-free-expression',
      summary: '记得这名亲卫没有套用现成说法，而是亲口给了一个回应。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-heard-future-origin-claim',
      summary: '记得这名亲卫声称来自后世，但尚未给出任何证明。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-observed-outer-duty',
      summary: '记得这名亲卫选择并完成了一项外侧职责，也看见了具体处理方法。',
    },
    {
      semanticId: 'memory-semantic.zhangfei-echoed-third-visit',
      summary: '记得自己在草堂重开后当面评价过这名亲卫的言行。',
    },
  ],
  evaluationDisplays: [
    {
      levelId: 'evaluation-level.zhangfei.unproven',
      summary: '尚未认可这名亲卫，只等实际行动。',
    },
    {
      levelId: 'evaluation-level.zhangfei.steady',
      summary: '认为这名亲卫至少知道自己的位置。',
    },
    {
      levelId: 'evaluation-level.zhangfei.reliable',
      summary: '认为这名亲卫说到做到，可以再交一件具体差事。',
    },
    {
      levelId: 'evaluation-level.zhangfei.repairing',
      summary: '记得这名亲卫先附和不满，后来用行动补回了本分。',
    },
    {
      levelId: 'evaluation-level.zhangfei.wary',
      summary: '对后世来客的怪说法保持警惕，等待可验证证据。',
    },
  ],
} as const;
