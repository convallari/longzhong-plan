import { useEffect, useMemo, useRef, useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../game-web-session-types';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { PageVisual } from './page-visual';
import { visiblePageTurns } from './player-interaction-policy';
import {
  buildReadingTimeline,
  readingStreamKey,
  shouldScheduleIdleReaction,
} from './reading-flow-policy';
import { SceneLines } from './scene-lines';

interface ScenePageProps {
  readonly view: FirstSliceRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
  readonly aiCapability: 'available' | 'disabled';
  readonly aiInteraction: GameWebAiInteraction;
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

function mergeLines(
  previous: readonly FirstSliceRuntimeView['lines'][number][],
  next: readonly FirstSliceRuntimeView['lines'][number][],
) {
  const seen = new Set(previous.map((line) => line.lineId));
  return [...previous, ...next.filter((line) => !seen.has(line.lineId))];
}

function StoryPanel({
  view,
  suppressRecentFeedback,
}: Pick<ScenePageProps, 'view' | 'suppressRecentFeedback'>) {
  const storyScroll = useRef<HTMLDivElement>(null);
  const streamKey = readingStreamKey({
    transition: view.page.transition,
    continuityId: view.page.continuityId,
    spreadId: view.pagination.spreadId,
  });
  const continuity = useRef(streamKey);
  const [displayedLines, setDisplayedLines] = useState(view.lines);
  useEffect(() => {
    if (continuity.current !== streamKey) {
      continuity.current = streamKey;
      setDisplayedLines(view.lines);
      if (storyScroll.current !== null) storyScroll.current.scrollTop = 0;
      return;
    }
    setDisplayedLines((current) => mergeLines(current, view.lines));
  }, [streamKey, view.lines]);
  return (
    <div ref={storyScroll} className="story-scroll" tabIndex={0}>
      {!suppressRecentFeedback && view.recentFeedbackLines.length > 0 && (
        <section className="feedback-block" aria-label="刚刚发生">
          <p className="eyebrow">刚刚发生</p>
          <SceneLines lines={view.recentFeedbackLines} instant />
        </section>
      )}
      <SceneLines lines={displayedLines} />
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
      {hasInteraction &&
        props.view.completion === null &&
        props.view.interaction.participation === 'required' &&
        props.view.page.objective !== null && (
          <p className="current-prompt">
            <span>眼下</span>
            {props.view.page.objective.label}
          </p>
        )}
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
  const transientReaction =
    props.aiInteraction.kind === 'complete' || props.aiInteraction.kind === 'ambient'
      ? props.aiInteraction.observableReaction
      : null;
  return (
    <section className="opening-layout">
      <PageVisual
        view={props.view}
        onOpenCharacter={props.onOpenCharacter}
        transientReaction={transientReaction}
      />
      <div className="opening-story">
        <StoryPanel view={props.view} suppressRecentFeedback={props.suppressRecentFeedback} />
      </div>
      <div className="opening-actions">
        <ActionDock {...props} />
      </div>
    </section>
  );
}

function StandardSpread(props: ScenePageProps) {
  const transientReaction =
    props.aiInteraction.kind === 'complete' || props.aiInteraction.kind === 'ambient'
      ? props.aiInteraction.observableReaction
      : null;
  return (
    <>
      <PageVisual
        view={props.view}
        onOpenCharacter={props.onOpenCharacter}
        transientReaction={transientReaction}
      />
      <section className={`right-page right-page--${props.view.page.template}`}>
        <StoryPanel view={props.view} suppressRecentFeedback={props.suppressRecentFeedback} />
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
