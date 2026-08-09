import { stableId } from '@longzhong/contracts';

export const FIRST_SLICE_ACTION_IDS = {
  takeGateDuty: stableId.action('action.act4.approach.take-gate-duty'),
  confirmOrder: stableId.action('action.act4.zhangfei.confirm-order'),
  confirmGuardDuty: stableId.action('action.act4.zhangfei.confirm-guard-duty'),
  confirmReserveJudgment: stableId.action('action.act4.zhangfei.confirm-reserve-judgment'),
  confirmEchoImpatience: stableId.action('action.act4.zhangfei.confirm-echo-impatience'),
  keepFollowersQuiet: stableId.action('action.act4.gate.keep-followers-quiet'),
  checkHorsesAndPerimeter: stableId.action('action.act4.gate.check-horses-and-perimeter'),
  holdPosition: stableId.action('action.act4.gate.hold-position'),
  continueToAwakening: stableId.action('action.act4.wait.continue-to-awakening'),
  continueToDeparture: stableId.action('action.act4.counsel.continue-to-departure'),
} as const;

export const FIRST_SLICE_FACT_IDS = {
  thirdVisitStarted: stableId.fact('fact.act4.third-visit-started'),
  playerAtGate: stableId.fact('fact.act4.player-at-gate'),
  fireThreatRestrainedByGuanyu: stableId.fact('fact.act4.fire-threat-restrained-by-guanyu'),
  noFire: stableId.fact('fact.act4.no-fire'),
  confirmedZhangfeiIntent: stableId.fact('fact.act4.confirmed-zhangfei-intent'),
  gateDutyAction: stableId.fact('fact.act4.gate-duty-action'),
  gateDutyCompleted: stableId.fact('fact.act4.gate-duty-completed'),
  zhangfeiEvaluation: stableId.fact('fact.act4.zhangfei-evaluation'),
  kongmingAwokeNaturally: stableId.fact('fact.act4.kongming-awoke-naturally'),
  playerRemainedOutsideCounsel: stableId.fact('fact.act4.player-remained-outside-counsel'),
  privateCounselCompleted: stableId.fact('fact.act4.private-counsel-completed'),
  kongmingAgreedToServe: stableId.fact('fact.act4.kongming-agreed-to-serve'),
  zhangfeiMemoryEchoed: stableId.fact('fact.act4.zhangfei-memory-echoed'),
} as const;

export const FIRST_SLICE_INTENT_IDS = {
  restateLordOrder: stableId.intent('intent.zhangfei.restate-lord-order'),
  redirectToGuardDuty: stableId.intent('intent.zhangfei.redirect-to-guard-duty'),
  reserveJudgment: stableId.intent('intent.zhangfei.reserve-judgment'),
  echoImpatience: stableId.intent('intent.zhangfei.echo-impatience'),
} as const;

export const FIRST_SLICE_GATE_DUTIES = {
  keepFollowersQuiet: 'gate-duty.keep-followers-quiet',
  checkHorsesAndPerimeter: 'gate-duty.check-horses-and-perimeter',
  holdPosition: 'gate-duty.hold-position',
} as const;

export const FIRST_SLICE_EVALUATION_LEVEL_IDS = {
  unproven: stableId.evaluationLevel('evaluation-level.zhangfei.unproven'),
  steady: stableId.evaluationLevel('evaluation-level.zhangfei.steady'),
  reliable: stableId.evaluationLevel('evaluation-level.zhangfei.reliable'),
  repairing: stableId.evaluationLevel('evaluation-level.zhangfei.repairing'),
} as const;

export const FIRST_SLICE_DUTY_IDS = {
  routineGuard: stableId.duty('duty.routine-guard'),
  thirdVisitGateWatch: stableId.duty('duty.third-visit-gate-watch'),
  returnEscortRearWatch: stableId.duty('duty.return-escort-rear-watch'),
} as const;

export const FIRST_SLICE_SCENE_IDS = {
  thirdVisitApproach: stableId.scene('scene.act4.third-visit-approach'),
  gateWatch: stableId.scene('scene.act4.gate-watch'),
  gateDuty: stableId.scene('scene.act4.gate-duty'),
  kongmingAwakens: stableId.scene('scene.act4.kongming-awakens'),
  privateCounsel: stableId.scene('scene.act4.private-counsel'),
  departureEcho: stableId.scene('scene.act4.departure-echo'),
} as const;

export const FIRST_SLICE_ACT_IDS = {
  thirdVisit: stableId.act('act.longzhong.third-visit'),
} as const;

export const FIRST_SLICE_EVALUATION_ID = stableId.evaluation(
  'evaluation.zhangfei.player-composure',
);
export const FIRST_SLICE_RELIABILITY_TOPIC_ID = stableId.topic('topic.player.gate-reliability');
export const FIRST_SLICE_CONCERN_TOPIC_ID = stableId.topic('topic.zhangfei.concern-for-lord');
export const FIRST_SLICE_COMMAND_TOPIC_ID = stableId.topic('topic.player.command-discipline');
