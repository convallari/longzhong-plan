import { useEffect, useMemo, useRef, useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction, GameWebTranscriptEntry } from '../game-web-session-types';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { pageObservation, PageVisual } from './page-visual';
import { visiblePageTurns } from './player-interaction-policy';
import {
  buildReadingTimeline,
  shouldScheduleIdleReaction,
  splitReadingEntries,
} from './reading-flow-policy';
import { ReadingPage, useReadingEntries } from './scene-reading-layout';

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
      <button
        className="page-turn page-turn--previous"
        type="button"
        disabled={busy || turning || !turns.previous}
        onClick={() => onTurnPage('previous')}
      >
        <span aria-hidden="true">←</span> 上一页
      </button>
      <span
        className="page-folio page-folio--left"
        aria-label={`左页，第 ${view.pagination.leftFolio} 页`}
      >
        {view.pagination.leftFolio}
      </span>
      <span
        className="page-folio page-folio--right"
        aria-label={`右页，第 ${view.pagination.rightFolio} 页`}
      >
        {view.pagination.rightFolio}
      </span>
      <button
        className="page-turn page-turn--next"
        type="button"
        disabled={busy || turning || !turns.next}
        onClick={() => onTurnPage('next')}
      >
        下一页 <span aria-hidden="true">→</span>
      </button>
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

function ReadingSpread(props: ScenePageProps) {
  const { entries, leftScroll, rightScroll } = useReadingEntries(props);
  const observationLineId = pageObservation(props.view)?.sourceLineId ?? null;
  const readableEntries =
    observationLineId === null
      ? entries
      : entries.filter((entry) => entry.entryId !== observationLineId);
  const { left, right } = splitReadingEntries(readableEntries);
  return (
    <>
      <section className={`left-page left-page--${props.view.page.template}`}>
        <PageVisual view={props.view} onOpenCharacter={props.onOpenCharacter} />
        <ReadingPage side="left" entries={left} scrollRef={leftScroll} />
      </section>
      <section className={`right-page right-page--${props.view.page.template}`}>
        <ReadingPage
          side="right"
          entries={right}
          scrollRef={rightScroll}
          interaction={props.aiInteraction}
          completion={props.view.completion}
          onAcknowledge={props.onAcknowledgeAi}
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
      <ReadingSpread {...props} />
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
