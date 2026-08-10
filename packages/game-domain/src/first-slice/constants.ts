import { stableId } from '@longzhong/contracts';

export const FIRST_SLICE_ACTION_IDS = {
  awakenIntoHistory: stableId.action('action.act4.awakening.enter-history'),
  observeLongzhongRoad: stableId.action('action.act4.approach.observe-road'),
  askWhyThirdVisit: stableId.action('action.act4.approach.ask-why-third-visit'),
  freeApproachInteraction: stableId.action('action.act4.approach.free-expression'),
  continueToOuterOrder: stableId.action('action.act4.approach.continue-to-outer-order'),
  acceptOuterOrder: stableId.action('action.act4.outer-order.accept-duty'),
  confirmOrder: stableId.action('action.act4.zhangfei.confirm-order'),
  confirmGuardDuty: stableId.action('action.act4.zhangfei.confirm-guard-duty'),
  confirmReserveJudgment: stableId.action('action.act4.zhangfei.confirm-reserve-judgment'),
  confirmEchoImpatience: stableId.action('action.act4.zhangfei.confirm-echo-impatience'),
  confirmSilence: stableId.action('action.act4.zhangfei.confirm-silence'),
  confirmFutureOrigin: stableId.action('action.act4.zhangfei.confirm-future-origin'),
  confirmAskWorthWaiting: stableId.action('action.act4.zhangfei.confirm-ask-worth-waiting'),
  freeZhangfeiResponse: stableId.action('action.act4.zhangfei.free-expression'),
  keepFollowersQuiet: stableId.action('action.act4.duty.keep-followers-quiet'),
  checkHorsesAndPerimeter: stableId.action('action.act4.duty.check-horses-and-perimeter'),
  holdPosition: stableId.action('action.act4.duty.hold-position'),
  freeDutyAction: stableId.action('action.act4.duty.free-action'),
  quietCalmByHand: stableId.action('action.act4.incident.quiet-calm-by-hand'),
  quietSplitFollowers: stableId.action('action.act4.incident.quiet-split-followers'),
  perimeterLeadRestlessHorse: stableId.action('action.act4.incident.perimeter-lead-horse'),
  perimeterCheckTrail: stableId.action('action.act4.incident.perimeter-check-trail'),
  holdStopCuriousServant: stableId.action('action.act4.incident.hold-stop-servant'),
  holdRepositionSilently: stableId.action('action.act4.incident.hold-reposition-silently'),
  freeIncidentAction: stableId.action('action.act4.incident.free-action'),
  continueToAwakening: stableId.action('action.act4.wait.continue-to-awakening'),
  continueToDeparture: stableId.action('action.act4.counsel.continue-to-departure'),
} as const;

export const FIRST_SLICE_FACT_IDS = {
  playerAwokeInHistory: stableId.fact('fact.player.awoke-in-history'),
  fragmentedFutureMemory: stableId.fact('fact.player.fragmented-future-memory'),
  thirdVisitStarted: stableId.fact('fact.act4.third-visit-started'),
  observedLongzhongRoad: stableId.fact('fact.act4.observed-longzhong-road'),
  askedWhyThirdVisit: stableId.fact('fact.act4.asked-why-third-visit'),
  playerApproachText: stableId.fact('fact.act4.player-approach-text'),
  playerAtOuterPost: stableId.fact('fact.act4.player-at-outer-post'),
  outerOrderAccepted: stableId.fact('fact.act4.outer-order-accepted'),
  fireThreatRestrainedByGuanyu: stableId.fact('fact.act4.fire-threat-restrained-by-guanyu'),
  noFire: stableId.fact('fact.act4.no-fire'),
  confirmedZhangfeiIntent: stableId.fact('fact.act4.confirmed-zhangfei-intent'),
  playerClaimedFutureOrigin: stableId.fact('fact.player.claimed-future-origin'),
  playerAskedWorthWaiting: stableId.fact('fact.act4.player-asked-worth-waiting'),
  playerZhangfeiText: stableId.fact('fact.act4.player-zhangfei-text'),
  gateDutyAction: stableId.fact('fact.act4.gate-duty-action'),
  playerDutyText: stableId.fact('fact.act4.player-duty-text'),
  gateIncident: stableId.fact('fact.act4.gate-incident'),
  gateIncidentMethod: stableId.fact('fact.act4.gate-incident-method'),
  playerIncidentText: stableId.fact('fact.act4.player-incident-text'),
  gateDutyCompleted: stableId.fact('fact.act4.gate-duty-completed'),
  zhangfeiEvaluation: stableId.fact('fact.act4.zhangfei-evaluation'),
  kongmingAwokeNaturally: stableId.fact('fact.act4.kongming-awoke-naturally'),
  playerRemainedOutsideCounsel: stableId.fact('fact.act4.player-remained-outside-counsel'),
  privateCounselCompleted: stableId.fact('fact.act4.private-counsel-completed'),
  kongmingAgreedToServe: stableId.fact('fact.act4.kongming-agreed-to-serve'),
  zhangfeiMemoryEchoed: stableId.fact('fact.act4.zhangfei-memory-echoed'),
} as const;

export const FIRST_SLICE_INTENT_IDS = {
  askWhyThirdVisit: stableId.intent('intent.player.ask-why-third-visit'),
  freeApproachExpression: stableId.intent('intent.player.free-expression'),
  restateLordOrder: stableId.intent('intent.zhangfei.restate-lord-order'),
  redirectToGuardDuty: stableId.intent('intent.zhangfei.redirect-to-guard-duty'),
  reserveJudgment: stableId.intent('intent.zhangfei.reserve-judgment'),
  echoImpatience: stableId.intent('intent.zhangfei.echo-impatience'),
  remainSilent: stableId.intent('intent.zhangfei.remain-silent'),
  claimFutureOrigin: stableId.intent('intent.zhangfei.claim-future-origin'),
  askWorthWaiting: stableId.intent('intent.zhangfei.ask-worth-waiting'),
  freeExpression: stableId.intent('intent.zhangfei.free-expression'),
} as const;

export const FIRST_SLICE_GATE_DUTIES = {
  keepFollowersQuiet: 'gate-duty.keep-followers-quiet',
  checkHorsesAndPerimeter: 'gate-duty.check-horses-and-perimeter',
  holdPosition: 'gate-duty.hold-position',
  playerDescribed: 'gate-duty.player-described',
} as const;

export const FIRST_SLICE_GATE_INCIDENTS = {
  restlessFollowers: 'gate-incident.restless-followers',
  startledHorse: 'gate-incident.startled-horse',
  curiousServant: 'gate-incident.curious-servant',
  responsiveOuterDisturbance: 'gate-incident.responsive-outer-disturbance',
} as const;

export const FIRST_SLICE_EVALUATION_LEVEL_IDS = {
  unproven: stableId.evaluationLevel('evaluation-level.zhangfei.unproven'),
  steady: stableId.evaluationLevel('evaluation-level.zhangfei.steady'),
  reliable: stableId.evaluationLevel('evaluation-level.zhangfei.reliable'),
  repairing: stableId.evaluationLevel('evaluation-level.zhangfei.repairing'),
  wary: stableId.evaluationLevel('evaluation-level.zhangfei.wary'),
} as const;

export const FIRST_SLICE_DUTY_IDS = {
  routineRetinue: stableId.duty('duty.routine-retinue'),
  thirdVisitOuterDuty: stableId.duty('duty.third-visit-outer-duty'),
  returnEscortRearOrder: stableId.duty('duty.return-escort-rear-order'),
  returnEscortRouteWatch: stableId.duty('duty.return-escort-route-watch'),
  returnEscortClosePost: stableId.duty('duty.return-escort-close-post'),
} as const;

export const FIRST_SLICE_SCENE_IDS = {
  memoryAwakening: stableId.scene('scene.act4.memory-awakening'),
  thirdVisitApproach: stableId.scene('scene.act4.third-visit-approach'),
  outerOrder: stableId.scene('scene.act4.outer-order'),
  zhangfeiQuestion: stableId.scene('scene.act4.zhangfei-question'),
  gateDuty: stableId.scene('scene.act4.gate-duty'),
  gateIncident: stableId.scene('scene.act4.gate-incident'),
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
export const FIRST_SLICE_RELIABILITY_TOPIC_ID = stableId.topic('topic.player.outer-reliability');
export const FIRST_SLICE_CONCERN_TOPIC_ID = stableId.topic('topic.zhangfei.concern-for-lord');
export const FIRST_SLICE_COMMAND_TOPIC_ID = stableId.topic('topic.player.command-discipline');
export const FIRST_SLICE_FUTURE_CLAIM_TOPIC_ID = stableId.topic('topic.player.future-origin-claim');
export const FIRST_SLICE_FUTURE_CLAIM_MATTER_ID = stableId.matter(
  'matter.zhangfei.future-origin-claim',
);
