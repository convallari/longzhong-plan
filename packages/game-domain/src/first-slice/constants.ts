import { stableId } from '@longzhong/contracts';

export const FIRST_SLICE_ACTION_IDS = {
  askDeliveryRecipient: stableId.action('action.act3.delivery.ask-recipient'),
  askDeliveryIntrusion: stableId.action('action.act3.delivery.ask-intrusion'),
  askDeliveryReport: stableId.action('action.act3.delivery.ask-report'),
  acceptDelivery: stableId.action('action.act3.delivery.accept'),
  selectSincereIntent: stableId.action('action.act3.material.select-sincere-intent-note'),
  selectRecentBattle: stableId.action('action.act3.material.select-recent-battle-record'),
  selectLocalConditions: stableId.action('action.act3.material.select-local-conditions-log'),
  leaveWithServant: stableId.action('action.act3.delivery.choose-leave-with-servant'),
  verifyReceipt: stableId.action('action.act3.delivery.choose-verify-receipt'),
  continueFromReceipt: stableId.action('action.act3.receipt.continue-to-report'),
  answerGroundedObservation: stableId.action('action.act3.encounter.answer-grounded-observation'),
  answerVirtueAffirmation: stableId.action('action.act3.encounter.answer-virtue-affirmation'),
  answerRoleBounded: stableId.action('action.act3.encounter.answer-role-bounded'),
  followupProvideEvidence: stableId.action('action.act3.encounter.followup-provide-evidence'),
  followupAskClarify: stableId.action('action.act3.encounter.followup-ask-clarify'),
  followupCloseRespectfully: stableId.action('action.act3.encounter.followup-close-respectfully'),
  reportAccuratePrivate: stableId.action('action.act3.report.accurate-private'),
  reportReceiptOnly: stableId.action('action.act3.report.receipt-only'),
  reportInflated: stableId.action('action.act3.report.inflated'),
  correctInflatedReport: stableId.action('action.act3.report.correct-self'),
  keepInflatedClaim: stableId.action('action.act3.report.keep-claim'),
  continueFromCheckpoint: stableId.action('action.act3.checkpoint.continue-to-third-visit'),
  courtyardDirectDeescalation: stableId.action('action.act4.courtyard.direct-deescalation'),
  courtyardGuanyuSupport: stableId.action('action.act4.courtyard.guanyu-support'),
  courtyardHoldPosition: stableId.action('action.act4.courtyard.hold-position'),
  continueFromIdentityReveal: stableId.action('action.act4.reveal.continue-to-reward'),
  acceptSealedScroll: stableId.action('action.act4.reward.accept-sealed-scroll'),
  repeatSealedScrollInstruction: stableId.action(
    'action.act4.reward.repeat-sealed-scroll-instruction',
  ),
  deliverSealedScroll: stableId.action('action.act4.handover.deliver-sealed-scroll'),
} as const;

export const FIRST_SLICE_FACT_IDS = {
  deliveryAuthorized: stableId.fact('fact.act3.delivery-authorized'),
  deliveryBoundaryChoice: stableId.fact('fact.act3.delivery-boundary-choice'),
  selectedMaterial: stableId.fact('fact.act3.selected-material'),
  deliveryProcedure: stableId.fact('fact.act3.delivery-procedure'),
  receiptConfirmed: stableId.fact('fact.act3.receipt-confirmed'),
  deliveryWithoutDisturbance: stableId.fact('fact.act3.delivery-without-disturbance'),
  encountered: stableId.fact('fact.act3.encountered'),
  confirmedIntent: stableId.fact('fact.act3.confirmed-intent'),
  groundedEvidence: stableId.fact('fact.act3.grounded-evidence'),
  encounterCompleted: stableId.fact('fact.act3.encounter-completed'),
  reportMode: stableId.fact('fact.act3.report-mode'),
  discretionObserved: stableId.fact('fact.act3.discretion-observed'),
  accuratePrivateReport: stableId.fact('fact.act3.accurate-private-report'),
  reportCorrected: stableId.fact('fact.act3.report-corrected'),
  reportClaimMaintained: stableId.fact('fact.act3.report-claim-maintained'),
  courtyardReliability: stableId.fact('fact.act4.courtyard-reliability'),
  courtyardAction: stableId.fact('fact.act4.courtyard-action'),
  identityRevealed: stableId.fact('fact.act4.identity-revealed'),
  rewardTier: stableId.fact('fact.act4.reward-tier'),
  rewardVariant: stableId.fact('fact.act4.reward-variant'),
  sealedScrollAccepted: stableId.fact('fact.act4.sealed-scroll-accepted'),
  sealedScrollInstructionRepeated: stableId.fact('fact.act4.sealed-scroll-instruction-repeated'),
  sealedScrollDelivered: stableId.fact('fact.act4.sealed-scroll-delivered'),
  sealedScrollDutyFulfilled: stableId.fact('fact.act4.sealed-scroll-duty-fulfilled'),
} as const;

export const FIRST_SLICE_REPORT_MODES = {
  receiptOnly: 'report-mode.receipt-only',
  accuratePrivate: 'report-mode.accurate-private',
  inflated: 'report-mode.inflated',
  inflatedCorrected: 'report-mode.inflated-corrected',
  keepClaim: 'report-mode.keep-claim',
} as const;

export const FIRST_SLICE_MATERIAL_IDS = {
  sincereIntent: 'material.sincere-intent-note',
  recentBattle: 'material.recent-battle-record',
  localConditions: 'material.local-conditions-log',
} as const;

export const FIRST_SLICE_PROCEDURE_IDS = {
  leaveWithServant: 'procedure.leave-with-servant',
  verifyReceipt: 'procedure.verify-receipt',
} as const;

export const FIRST_SLICE_REWARD_TIERS = {
  unnoticed: 'reward-tier.unnoticed',
  recognized: 'reward-tier.recognized',
  worthAskingAgain: 'reward-tier.worth-asking-again',
  trustedForSmallTask: 'reward-tier.trusted-for-small-task',
} as const;

export const FIRST_SLICE_REWARD_VARIANTS = {
  unnoticed: 'reward-variant.unnoticed',
  recognized: 'reward-variant.recognized',
  worthAskingAgain: 'reward-variant.worth-asking-again',
  trustedForSmallTask: 'reward-variant.trusted-for-small-task',
  repair: 'reward-variant.repair',
  keepClaim: 'reward-variant.keep-claim',
} as const;

export const FIRST_SLICE_EVALUATION_LEVEL_IDS = {
  unnoticed: stableId.evaluationLevel('evaluation-level.unnoticed'),
  recognized: stableId.evaluationLevel('evaluation-level.recognized'),
  worthAskingAgain: stableId.evaluationLevel('evaluation-level.worth-asking-again'),
  trustedForSmallTask: stableId.evaluationLevel('evaluation-level.trusted-for-small-task'),
} as const;

export const FIRST_SLICE_DUTY_IDS = {
  routineGuard: stableId.duty('duty.routine-guard'),
  futureQuestionCandidate: stableId.duty('duty.future-question-candidate'),
  sealedScrollCourier: stableId.duty('duty.sealed-scroll-courier'),
} as const;

export const FIRST_SLICE_SCENE_IDS = {
  authorizedDelivery: stableId.scene('scene.act3.authorized-delivery'),
  deliveryPreparation: stableId.scene('scene.act3.delivery-preparation'),
  unnamedCultivator: stableId.scene('scene.act3.unnamed-cultivator'),
  receiptOnly: stableId.scene('scene.act3.receipt-only'),
  returnReport: stableId.scene('scene.act3.return-report'),
  sliceCheckpoint: stableId.scene('scene.act3.slice-checkpoint'),
  courtyardWait: stableId.scene('scene.act4.courtyard-wait'),
  identityReveal: stableId.scene('scene.act4.identity-reveal'),
  sliceReward: stableId.scene('scene.act4.slice-reward'),
  newyeHandover: stableId.scene('scene.act4.newye-handover'),
} as const;

export const FIRST_SLICE_ACT_IDS = {
  secondVisit: stableId.act('act.longzhong.second-visit'),
  thirdVisit: stableId.act('act.longzhong.third-visit'),
} as const;

export const FIRST_SLICE_INTENT_IDS = {
  groundedObservation: stableId.intent('intent.answer.grounded-observation'),
  virtueAffirmation: stableId.intent('intent.answer.virtue-affirmation'),
  roleBounded: stableId.intent('intent.answer.role-bounded'),
  provideEvidence: stableId.intent('intent.followup.provide-evidence'),
  askClarify: stableId.intent('intent.followup.ask-clarify'),
  closeRespectfully: stableId.intent('intent.followup.close-respectfully'),
} as const;

export const FIRST_SLICE_EVALUATION_ID = stableId.evaluation('evaluation.zhuge.player-reliability');
export const FIRST_SLICE_FOLLOWUP_MATTER_ID = stableId.matter('matter.zhuge.first-slice-follow-up');
export const FIRST_SLICE_RELIABILITY_TOPIC_ID = stableId.topic('topic.player.reliability');
