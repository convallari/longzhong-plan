import type { Act3WorldSessionSnapshot } from './act3-world-session-types';

export function canRetrySceneFailure(view: NonNullable<Act3WorldSessionSnapshot['view']>): boolean {
  return (
    view.paused &&
    (view.pauseReason === 'ai_failure' ||
      view.pauseReason === 'invalid_proposal' ||
      view.pauseReason === 'invalid_arbitration')
  );
}

export function shouldResumeInterruptedBeat(
  view: NonNullable<Act3WorldSessionSnapshot['view']>,
): boolean {
  return (
    !view.paused &&
    (view.interactionStage !== null || view.action.pendingEvidenceInteractionId !== null)
  );
}

export function canScheduleAutomaticEvolution(
  snapshot: Act3WorldSessionSnapshot,
  resourcesReady: boolean,
  hasLoadedWorld: boolean,
  pageVisible: boolean,
  _playerCompositionActive = false,
  miniGameEnabled = false,
): boolean {
  void _playerCompositionActive;
  const view = snapshot.view;
  const miniGameAwaitingPlayer =
    miniGameEnabled &&
    (view?.miniGame?.status === 'available' || view?.miniGame?.status === 'technical_failed');
  return (
    resourcesReady &&
    hasLoadedWorld &&
    snapshot.phase === 'playing' &&
    !snapshot.busy &&
    view !== null &&
    !view.paused &&
    !view.completed &&
    pageVisible &&
    !miniGameAwaitingPlayer &&
    view.action.automaticAdvanceDelayMs !== null
  );
}

export function canInterruptAutomaticEvolution(snapshot: Act3WorldSessionSnapshot): boolean {
  return snapshot.busy && snapshot.busyStage === 'autonomous';
}

export function canStartPlayerSubmission(
  snapshot: Act3WorldSessionSnapshot,
  resourcesReady: boolean,
): boolean {
  return (
    resourcesReady &&
    (!snapshot.busy || canInterruptAutomaticEvolution(snapshot)) &&
    !snapshot.view?.paused
  );
}
