import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction, GameWebTranscriptEntry } from '../game-web-session-types';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { PageVisual } from './page-visual';
import { visiblePageTurns } from './player-interaction-policy';
import {
  buildReadingTimeline,
  readingStreamKey,
  shouldScheduleIdleReaction,
} from './reading-flow-policy';
import { ProgressiveText } from './progressive-text';

interface ScenePageProps {
  readonly view: FirstSliceRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
  readonly aiCapability: 'available' | 'disabled';
  readonly aiInteraction: GameWebAiInteraction;
  readonly transcript: readonly GameWebTranscriptEntry[];
  readonly suppressRecentFeedback: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSelectOption: (option: FirstSliceRuntimeOption) => void;
  readonly onClassifyDraft: () => void;
  readonly onConfirmInteraction: () => void;
  readonly onCancelAi: () => void;
  readonly onAcknowledgeAi: () => void;
  readonly onPlayerIdle: () => void;
  readonly onRetry: () => void;
  readonly onTurnPage: (direction: 'previous' | 'next') => void;
  readonly onReturn: () => void;
  readonly onOpenCharacter: () => void;
}

function SceneToolbar({ view, onReturn }: Pick<ScenePageProps, 'view' | 'onReturn'>) {
  const sceneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    sceneTitle.current?.focus();
  }, [view.pagination.spreadId, view.sequence]);
  return (
    <header className="book-toolbar">
      <button className="toolbar-button toolbar-button--return" type="button" onClick={onReturn}>
        <span aria-hidden="true">←</span> 返回与系统
      </button>
      <div className="scene-heading">
        <span>{view.page.progressLabel ?? view.chapterSummary.subtitle}</span>
        <h1 ref={sceneTitle} className="scene-title" tabIndex={-1}>
          {view.sceneTitle}
        </h1>
      </div>
    </header>
  );
}

interface TimelineEntry {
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
      kind: 'dialogue',
      speakerName: '我',
      text: entry.text,
      animate: false,
    }));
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

function StoryPanel({
  view,
  transcript,
  aiInteraction,
  onAcknowledgeAi,
  suppressRecentFeedback,
}: Pick<
  ScenePageProps,
  'view' | 'transcript' | 'aiInteraction' | 'onAcknowledgeAi' | 'suppressRecentFeedback'
>) {
  const storyScroll = useRef<HTMLDivElement>(null);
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
    const additions = transcriptEntries(transcript, view.page.continuityId);
    setEntries((current) => mergeEntries(current, additions));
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
      if (storyScroll.current !== null) storyScroll.current.scrollTop = 0;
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
  return (
    <div ref={storyScroll} className="story-scroll" tabIndex={0}>
      <Timeline entries={entries} />
      <LiveTurn interaction={aiInteraction} onAcknowledge={onAcknowledgeAi} />
      {view.completion !== null && (
        <section className="completion-card" aria-labelledby="completionTitle">
          <p className="eyebrow">这一页写完了</p>
          <h2 id="completionTitle">孔明出山，你的经历仍会继续</h2>
          <p>史页留下大势，人物留下对你的判断；未决的说法与新职责会在后续延续。</p>
        </section>
      )}
    </div>
  );
}

function SaveError(props: Pick<ScenePageProps, 'message' | 'retryAvailable' | 'busy' | 'onRetry'>) {
  if (props.message === null) return null;
  return (
    <div className="status-message status-message--error" role="alert">
      <span>{props.message}</span>
      {props.retryAvailable && (
        <button
          className="secondary-button"
          type="button"
          disabled={props.busy}
          onClick={props.onRetry}
        >
          重试
        </button>
      )}
    </div>
  );
}

function ActionDock(props: ScenePageProps) {
  const hasInteraction =
    props.view.options.length > 0 ||
    props.view.interaction.freeText !== null ||
    props.aiInteraction.kind !== 'idle';
  return (
    <div className={`action-dock action-dock--${props.view.page.template}`}>
      <SaveError {...props} />
      {props.view.completion !== null ? (
        <button
          className="primary-button completion-action"
          disabled={props.busy}
          onClick={props.onReturn}
        >
          回到章节目录
        </button>
      ) : hasInteraction ? (
        <AiDialogue
          view={props.view}
          interaction={props.aiInteraction}
          capability={props.aiCapability}
          busy={props.busy}
          draft={props.draft}
          onDraftChange={props.onDraftChange}
          onSelectOption={props.onSelectOption}
          onClassifyDraft={props.onClassifyDraft}
          onConfirmInteraction={props.onConfirmInteraction}
          onCancelAi={props.onCancelAi}
          onAcknowledgeAi={props.onAcknowledgeAi}
        />
      ) : null}
    </div>
  );
}

function PageTurner({
  view,
  busy,
  onTurnPage,
  turning,
}: Pick<ScenePageProps, 'view' | 'busy' | 'onTurnPage'> & { readonly turning: boolean }) {
  const turns = visiblePageTurns(view.pagination);
  if (!turns.show) return null;
  return (
    <nav className="page-turner" aria-label="当前场景分页">
      {turns.previous ? (
        <button
          className="page-turn page-turn--previous"
          type="button"
          disabled={busy || turning}
          onClick={() => onTurnPage('previous')}
        >
          上一页
        </button>
      ) : (
        <span aria-hidden="true" />
      )}
      <span className="visually-hidden">
        第 {view.pagination.index + 1} / {view.pagination.count} 页
      </span>
      {turns.next ? (
        <button
          className="page-turn page-turn--next"
          type="button"
          disabled={busy || turning}
          onClick={() => onTurnPage('next')}
        >
          下一页
        </button>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
}

function usePlayerActivity(): number {
  const [activity, setActivity] = useState(0);
  useEffect(() => {
    const record = () => setActivity((current) => current + 1);
    globalThis.addEventListener('pointerdown', record, { passive: true });
    globalThis.addEventListener('keydown', record);
    globalThis.addEventListener('wheel', record, { passive: true });
    return () => {
      globalThis.removeEventListener('pointerdown', record);
      globalThis.removeEventListener('keydown', record);
      globalThis.removeEventListener('wheel', record);
    };
  }, []);
  return activity;
}

function useIdlePresence(props: ScenePageProps): void {
  const activity = usePlayerActivity();
  const readingMs = useMemo(
    () => buildReadingTimeline(props.view.lines).totalMs,
    [props.view.lines],
  );
  useEffect(() => {
    if (
      !shouldScheduleIdleReaction({
        hasIdle: props.view.interaction.idle !== null,
        busy: props.busy,
        interactionKind: props.aiInteraction.kind,
        draft: props.draft,
      })
    ) {
      return undefined;
    }
    const idle = props.view.interaction.idle;
    if (idle === null) return undefined;
    const timer = globalThis.setTimeout(props.onPlayerIdle, readingMs + idle.delayMs);
    return () => globalThis.clearTimeout(timer);
  }, [
    activity,
    props.aiInteraction.kind,
    props.busy,
    props.draft,
    props.onPlayerIdle,
    props.view.interaction.idle,
    props.view.pagination.spreadId,
    props.view.sequence,
    readingMs,
  ]);
}

function OpeningSpread(props: ScenePageProps) {
  return (
    <section className="opening-layout">
      <PageVisual view={props.view} onOpenCharacter={props.onOpenCharacter} />
      <div className="opening-story">
        <StoryPanel
          view={props.view}
          transcript={props.transcript}
          aiInteraction={props.aiInteraction}
          onAcknowledgeAi={props.onAcknowledgeAi}
          suppressRecentFeedback={props.suppressRecentFeedback}
        />
      </div>
      <div className="opening-actions">
        <ActionDock {...props} />
      </div>
    </section>
  );
}

function StandardSpread(props: ScenePageProps) {
  return (
    <>
      <PageVisual view={props.view} onOpenCharacter={props.onOpenCharacter} />
      <section className={`right-page right-page--${props.view.page.template}`}>
        <StoryPanel
          view={props.view}
          transcript={props.transcript}
          aiInteraction={props.aiInteraction}
          onAcknowledgeAi={props.onAcknowledgeAi}
          suppressRecentFeedback={props.suppressRecentFeedback}
        />
        <ActionDock {...props} />
      </section>
    </>
  );
}

export function ScenePage(props: ScenePageProps) {
  useIdlePresence(props);
  const [turning, setTurning] = useState<'previous' | 'next' | 'arriving' | null>(null);
  const previousContinuity = useRef(props.view.page.continuityId);
  useEffect(() => {
    if (previousContinuity.current === props.view.page.continuityId) return undefined;
    previousContinuity.current = props.view.page.continuityId;
    if (props.view.page.transition !== 'turn' || reducedMotionPreferred()) return undefined;
    setTurning('arriving');
    return undefined;
  }, [props.view.page.continuityId, props.view.page.transition]);
  useEffect(() => {
    if (turning === null) return undefined;
    const timer = globalThis.setTimeout(() => setTurning(null), 620);
    return () => globalThis.clearTimeout(timer);
  }, [turning]);
  const turnPage = (direction: 'previous' | 'next') => {
    if (turning !== null || props.busy) return;
    if (reducedMotionPreferred()) {
      props.onTurnPage(direction);
      return;
    }
    setTurning(direction);
    globalThis.setTimeout(() => props.onTurnPage(direction), 240);
  };
  return (
    <BookFrame
      label={`当前位置：${props.view.sceneTitle}`}
      className={`scene-spread scene-spread--${props.view.page.template}${turning === null ? '' : ` book-spread--turn-${turning}`}`}
    >
      <SceneToolbar view={props.view} onReturn={props.onReturn} />
      {props.view.page.template === 'opening' ? (
        <OpeningSpread {...props} />
      ) : (
        <StandardSpread {...props} />
      )}
      <PageTurner
        view={props.view}
        busy={props.busy}
        onTurnPage={turnPage}
        turning={turning !== null}
      />
    </BookFrame>
  );
}

function reducedMotionPreferred(): boolean {
  return globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
