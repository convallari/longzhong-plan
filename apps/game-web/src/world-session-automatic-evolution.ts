import type { Act3WorldSessionSnapshot } from './act3-world-session-types';

export function canScheduleAutomaticEvolution(
  snapshot: Act3WorldSessionSnapshot,
  resourcesReady: boolean,
  hasLoadedWorld: boolean,
  pageVisible: boolean,
): boolean {
  const view = snapshot.view;
  return (
    resourcesReady &&
    hasLoadedWorld &&
    snapshot.phase === 'playing' &&
    !snapshot.busy &&
    view !== null &&
    !view.paused &&
    !view.completed &&
    pageVisible &&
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
