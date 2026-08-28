import type { Act3WorldSessionSnapshot } from './act3-world-session-types';
import type { WorldBeatProgress } from './controller';

export type PresentationPause = (durationMs: number) => Promise<void>;

const EVENT_PRESENTATION_PAUSE_MS = 2_000;
const BEAT_REVEAL_PAUSE_MS = 2_000;

export function createWorldSessionProgressPresenter(
  getSnapshot: () => Act3WorldSessionSnapshot,
  update: (change: Partial<Act3WorldSessionSnapshot>) => void,
  pause: PresentationPause,
): WorldBeatProgress {
  return async (view) => {
    const snapshot = getSnapshot();
    const autonomous = snapshot.busyStage === 'autonomous';
    const previousRevision = snapshot.view?.revision ?? view.revision;
    const acceptedEvent = view.events.at(-1);
    const revealsBeats = view.revision > previousRevision && (acceptedEvent?.beats.length ?? 0) > 1;
    update({
      view,
      busy: true,
      busyStage: autonomous
        ? 'autonomous'
        : view.interactionStage === 'awaiting_reactions'
          ? 'reacting'
          : 'advancing',
      concealedBeats: revealsBeats ? { eventId: acceptedEvent!.eventId, fromIndex: 1 } : null,
    });
    if (view.revision <= previousRevision) return;
    if (revealsBeats && acceptedEvent !== undefined) {
      for (let index = 1; index < acceptedEvent.beats.length; index += 1) {
        await pause(BEAT_REVEAL_PAUSE_MS);
        update({
          concealedBeats:
            index + 1 < acceptedEvent.beats.length
              ? { eventId: acceptedEvent.eventId, fromIndex: index + 1 }
              : null,
        });
      }
    }
    await pause(EVENT_PRESENTATION_PAUSE_MS);
  };
}
