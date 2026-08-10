import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import type { FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction, GameWebTranscriptEntry } from '../game-web-session-types';
import { readingStreamKey } from './reading-flow-policy';
import { ProgressiveText } from './progressive-text';

export interface TimelineEntry {
  readonly entryId: string;
  readonly kind: 'dialogue' | 'narration' | 'system' | 'thought';
  readonly speakerName: string | null;
  readonly text: string;
  readonly animate: boolean;
}

function mergeEntries(previous: readonly TimelineEntry[], next: readonly TimelineEntry[]) {
  const seen = new Set(previous.map((entry) => entry.entryId));
  const seenTurns = new Set(
    previous.map((entry) => `${entry.speakerName ?? ''}\u0000${entry.text}`),
  );
  return [
    ...previous,
    ...next.filter(
      (entry) =>
        !seen.has(entry.entryId) && !seenTurns.has(`${entry.speakerName ?? ''}\u0000${entry.text}`),
    ),
  ];
}

function runtimeEntries(lines: FirstSliceRuntimeView['lines']): TimelineEntry[] {
  return lines.map((line) => ({
    entryId: line.lineId,
    kind: line.kind,
    speakerName: line.speakerName,
    text: line.text,
    animate: true,
  }));
}

function transcriptEntries(
  entries: readonly GameWebTranscriptEntry[],
  continuityId: string,
): TimelineEntry[] {
  return entries
    .filter((entry) => entry.continuityId === continuityId)
    .map(({ entryId, kind, speakerName, text }) => ({
      entryId,
      kind,
      speakerName,
      text,
      animate: false,
    }));
}

function savedPlayerEntries(
  entries: FirstSliceRuntimeView['playerTurns'],
  continuityId: string,
): TimelineEntry[] {
  return entries
    .filter((entry) => entry.continuityId === continuityId)
    .map((entry) => ({
      entryId: entry.turnId,
      kind: 'dialogue' as const,
      speakerName: '我',
      text: entry.text,
      animate: false,
    }));
}

interface ReadingEntriesInput {
  readonly view: FirstSliceRuntimeView;
  readonly transcript: readonly GameWebTranscriptEntry[];
  readonly suppressRecentFeedback: boolean;
}

export function useReadingEntries(input: ReadingEntriesInput): {
  readonly entries: readonly TimelineEntry[];
  readonly leftScroll: RefObject<HTMLDivElement | null>;
  readonly rightScroll: RefObject<HTMLDivElement | null>;
} {
  const { view, transcript, suppressRecentFeedback } = input;
  const leftScroll = useRef<HTMLDivElement>(null);
  const rightScroll = useRef<HTMLDivElement>(null);
  const streamKey = readingStreamKey({
    transition: view.page.transition,
    continuityId: view.page.continuityId,
    spreadId: view.pagination.spreadId,
  });
  const continuity = useRef(streamKey);
  const [entries, setEntries] = useState<TimelineEntry[]>(
    mergeEntries(
      runtimeEntries(view.lines),
      savedPlayerEntries(view.playerTurns, view.page.continuityId),
    ),
  );

  useEffect(() => {
    setEntries((current) =>
      mergeEntries(current, transcriptEntries(transcript, view.page.continuityId)),
    );
  }, [transcript, view.page.continuityId]);

  useEffect(() => {
    if (continuity.current !== streamKey) {
      continuity.current = streamKey;
      setEntries(
        mergeEntries(runtimeEntries(view.lines), [
          ...savedPlayerEntries(view.playerTurns, view.page.continuityId),
          ...transcriptEntries(transcript, view.page.continuityId),
        ]),
      );
      if (leftScroll.current !== null) leftScroll.current.scrollTop = 0;
      if (rightScroll.current !== null) rightScroll.current.scrollTop = 0;
      return;
    }
    const additions = [
      ...transcriptEntries(transcript, view.page.continuityId),
      ...savedPlayerEntries(view.playerTurns, view.page.continuityId),
      ...(suppressRecentFeedback ? [] : runtimeEntries(view.recentFeedbackLines)),
      ...runtimeEntries(view.lines),
    ];
    setEntries((current) => mergeEntries(current, additions));
  }, [
    streamKey,
    suppressRecentFeedback,
    transcript,
    view.lines,
    view.page.continuityId,
    view.playerTurns,
    view.recentFeedbackLines,
  ]);

  return { entries, leftScroll, rightScroll };
}

function Timeline({ entries }: { readonly entries: readonly TimelineEntry[] }) {
  return (
    <div className="scene-timeline" aria-label="当前场景记录">
      {entries.map((entry, index) => {
        const startDelayMs = Math.min(2_400, 320 + index * 720);
        return (
          <p
            className={`scene-line scene-line--${entry.kind} scene-line--${entry.speakerName === null ? 'unspoken' : 'spoken'}`}
            key={entry.entryId}
            style={{ '--reveal-delay': `${startDelayMs}ms` } as CSSProperties}
          >
            {entry.speakerName !== null && <strong>{entry.speakerName}</strong>}
            {entry.kind === 'dialogue' && entry.animate ? (
              <ProgressiveText text={entry.text} startDelayMs={startDelayMs} showSkip={false} />
            ) : (
              <span>{entry.text}</span>
            )}
          </p>
        );
      })}
    </div>
  );
}

function LiveTurn({
  interaction,
  onAcknowledge,
}: {
  readonly interaction: GameWebAiInteraction;
  readonly onAcknowledge: () => void;
}) {
  const [speechComplete, setSpeechComplete] = useState(false);
  useEffect(() => setSpeechComplete(false), [interaction]);
  if (interaction.kind !== 'complete' && interaction.kind !== 'ambient') return null;
  return (
    <section className="live-scene-turn" aria-live="polite">
      <p className="scene-line scene-line--narration scene-line--unspoken">
        <span>{interaction.observableReaction}</span>
      </p>
      <p className="scene-line scene-line--dialogue scene-line--spoken">
        {interaction.speakerName !== null && <strong>{interaction.speakerName}</strong>}
        <ProgressiveText
          text={interaction.text}
          showSkip
          onComplete={() => setSpeechComplete(true)}
        />
      </p>
      {interaction.transitionText !== null && speechComplete && (
        <p className="scene-line scene-line--narration scene-line--unspoken">
          <span>{interaction.transitionText}</span>
        </p>
      )}
      {interaction.kind === 'complete' && speechComplete && (
        <button
          className="primary-button expression-continue"
          type="button"
          onClick={onAcknowledge}
        >
          让这一刻继续
        </button>
      )}
    </section>
  );
}

interface ReadingPageProps {
  readonly side: 'left' | 'right';
  readonly entries: readonly TimelineEntry[];
  readonly scrollRef: RefObject<HTMLDivElement | null>;
  readonly interaction?: GameWebAiInteraction;
  readonly completion?: FirstSliceRuntimeView['completion'];
  readonly onAcknowledge?: () => void;
}

export function ReadingPage(props: ReadingPageProps) {
  return (
    <div
      ref={props.scrollRef}
      className={`page-story page-story--${props.side} story-scroll`}
      tabIndex={0}
    >
      <Timeline entries={props.entries} />
      {props.interaction !== undefined && props.onAcknowledge !== undefined && (
        <LiveTurn interaction={props.interaction} onAcknowledge={props.onAcknowledge} />
      )}
      {props.completion !== undefined && props.completion !== null && (
        <section className="completion-card" aria-labelledby="completionTitle">
          <p className="eyebrow">这一页写完了</p>
          <h2 id="completionTitle">孔明出山，你的经历仍会继续</h2>
          <p>史页留下大势，人物留下对你的判断；未决的说法与新职责会在后续延续。</p>
        </section>
      )}
    </div>
  );
}
