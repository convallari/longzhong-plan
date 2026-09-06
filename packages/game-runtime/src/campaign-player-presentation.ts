const DUTY_LABELS: Readonly<Record<string, string>> = {
  'duty.act1.field-verification': '核对所见，报给徐庶；阵势由他来定',
  'duty.act2.messenger-and-escort': '验明书信，再把疑点和送别安排说清',
  'duty.act3.retinue-preparation': '安顿人马行装，先定一路要保住什么',
  'duty.act4.outer-arrangements': '照应草庐外侧，把急报先交给关羽',
  'duty.act5.order-verification': '核对军令与分工，把疑点交给孔明',
  'duty.act6.assigned': '听清军师分派，报明自己能守的条件',
  'duty.act6.signal': '守住约定信号，另备失联时的传法',
  'duty.act6.liaison': '把亲见敌情与路线，送到指定接应者手里',
  'duty.act6.fire-support': '核对风向与火势条件，再报给军师',
  'duty.act6.local-interception': '按军令守住截击段，判断何时追、何时收',
  'duty.act6.escort': '护住在场人员，也把撤路留出来',
};

const INTERACTION_PROMPTS: Readonly<Record<string, string>> = {
  'duty.act1.field-verification': '徐庶在等你说明旗号变化：先报所见，再说你的判断。',
  'duty.act2.messenger-and-escort': '书信已经送到：先验信，再把疑点和送别安排说清。',
  'duty.act3.retinue-preparation': '求访还要继续：先安顿人马和行装，再说这一路要保住什么。',
  'duty.act4.outer-arrangements': '你守在草庐外侧：把急报的轻重和依据先交给关羽。',
  'duty.act5.order-verification': '军令已经下达：让各部说清各自要做什么，再把疑点交给孔明。',
  'duty.act6.assigned': '战事将起：听清军师交给你的那一段，先报明你能守住的条件。',
  'duty.act6.signal': '战事将起：守住约定信号，也说清失联时怎么传达。',
  'duty.act6.liaison': '敌情瞬息会变：把亲眼确认的消息，送到军师指定的接应者手里。',
  'duty.act6.fire-support': '火攻等不得含混：先核对风向与火势条件，再把依据报给军师。',
  'duty.act6.local-interception': '局部有变：按军令守住截击段，判断何时追、何时收。',
  'duty.act6.escort': '战场会乱：先护住在场人员，再把撤路留出来。',
};

export function campaignDutyLabel(dutyId: string): string | undefined {
  return DUTY_LABELS[dutyId];
}

export function campaignInteractionPrompt(dutyId: string | undefined): string {
  return (
    (dutyId === undefined ? null : INTERACTION_PROMPTS[dutyId]) ??
    '先看清眼前变化，再说出判断或准备采取的行动。'
  );
}
