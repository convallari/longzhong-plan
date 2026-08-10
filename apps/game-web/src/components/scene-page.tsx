import { useEffect, useMemo, useRef, useState } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction, GameWebTranscriptEntry } from '../game-web-session-types';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { PageVisual, sidebarObservation } from './page-visual';
import { visiblePageTurns } from './player-interaction-policy';
import {
  buildReadingTimeline,
  shouldScheduleIdleReaction,
  splitWorkbenchEntries,
  workbenchContinuationFitsLeft,
} from './reading-flow-policy';
import { sceneLayoutMode, type SceneLayoutMode } from './scene-layout-policy';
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
        <span>{view.chapterSummary.subtitle}</span>
        <h1 ref={sceneTitle} className="scene-title" tabIndex={-1}>
          {view.sceneTitle}
        </h1>
      </div>
    </header>
  );
}

function SceneSidebar({ view, onOpenCharacter }: Pick<ScenePageProps, 'view' | 'onOpenCharacter'>) {
  const observation = sidebarObservation(view);
  const objective =
    view.page.objective?.label === view.sceneTitle ? null : (view.page.objective ?? null);
  const duty = view.activeDuties.find((item) => item.label !== objective?.label) ?? null;
  const character = view.page.character;
  return (
    <aside className="scene-sidebar" aria-label="当前现场摘要">
      <p className="scene-sidebar__position">{view.page.progressLabel ?? '当前现场'}</p>
      {observation !== null && (
        <section className="scene-sidebar__section">
          <p className="eyebrow">此刻所见</p>
          <p>{observation.text}</p>
        </section>
      )}
      {character !== null && (
        <section className="scene-sidebar__section scene-sidebar__person">
          <span>正在现场</span>
          <strong>{character.displayName}</strong>
          <button type="button" onClick={onOpenCharacter}>
            查看已知关系
          </button>
        </section>
      )}
      {objective !== null && (
        <section className="scene-sidebar__section">
          <span>眼下要紧</span>
          <strong>{objective.label}</strong>
        </section>
      )}
      {duty !== null && (
        <section className="scene-sidebar__section scene-sidebar__duty">
          <span>手上职责</span>
          <strong>{duty.label}</strong>
        </section>
      )}
    </aside>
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

function readingEntriesWithoutObservation(
  view: FirstSliceRuntimeView,
  entries: ReturnType<typeof useReadingEntries>['entries'],
) {
  const observationLineId = sidebarObservation(view)?.sourceLineId ?? null;
  return observationLineId === null
    ? entries
    : entries.filter((entry) => entry.entryId !== observationLineId);
}

function liveInteractionEntries(interaction: GameWebAiInteraction) {
  if (interaction.kind !== 'complete' && interaction.kind !== 'ambient') return [];
  return [
    { speakerName: null, text: interaction.observableReaction },
    { speakerName: interaction.speakerName, text: interaction.text },
    ...(interaction.transitionText === null
      ? []
      : [{ speakerName: null, text: interaction.transitionText }]),
  ];
}

function WorkbenchSpread({
  props,
  entries,
  leftScroll,
  rightScroll,
}: {
  readonly props: ScenePageProps;
  readonly entries: ReturnType<typeof useReadingEntries>['entries'];
  readonly leftScroll: ReturnType<typeof useReadingEntries>['leftScroll'];
  readonly rightScroll: ReturnType<typeof useReadingEntries>['rightScroll'];
}) {
  const readableEntries = readingEntriesWithoutObservation(props.view, entries);
  const { left, right } = splitWorkbenchEntries(readableEntries);
  const continuation = liveInteractionEntries(props.aiInteraction);
  const interactionContinuesLeft =
    continuation.length > 0 && workbenchContinuationFitsLeft(readableEntries, continuation);
  return (
    <div className="scene-workbench">
      <section className="left-page left-page--workbench">
        <SceneSidebar view={props.view} onOpenCharacter={props.onOpenCharacter} />
        <ReadingPage
          side="left"
          entries={left}
          scrollRef={leftScroll}
          {...(interactionContinuesLeft
            ? { interaction: props.aiInteraction, onAcknowledge: props.onAcknowledgeAi }
            : {})}
        />
      </section>
      <section className={`right-page right-page--${props.view.page.template}`}>
        <ReadingPage
          side="right"
          entries={right}
          scrollRef={rightScroll}
          completion={props.view.completion}
          {...(interactionContinuesLeft
            ? {}
            : { interaction: props.aiInteraction, onAcknowledge: props.onAcknowledgeAi })}
        />
        <ActionDock {...props} />
      </section>
    </div>
  );
}

function EstablishingSpread({
  props,
  entries,
  leftScroll,
}: {
  readonly props: ScenePageProps;
  readonly entries: ReturnType<typeof useReadingEntries>['entries'];
  readonly leftScroll: ReturnType<typeof useReadingEntries>['leftScroll'];
}) {
  return (
    <section className="scene-illustration-layout scene-illustration-layout--establishing">
      <PageVisual view={props.view} onOpenCharacter={props.onOpenCharacter} />
      <div className="scene-illustration-layout__story">
        <ReadingPage side="left" entries={entries} scrollRef={leftScroll} />
      </div>
      <div className="scene-illustration-layout__actions">
        <ActionDock {...props} />
      </div>
    </section>
  );
}

function RegisteredIllustrationSpread({
  props,
  entries,
  rightScroll,
  mode,
}: {
  readonly props: ScenePageProps;
  readonly entries: ReturnType<typeof useReadingEntries>['entries'];
  readonly rightScroll: ReturnType<typeof useReadingEntries>['rightScroll'];
  readonly mode: Extract<SceneLayoutMode, 'portrait' | 'reference'>;
}) {
  return (
    <div className={`scene-illustration-layout scene-illustration-layout--${mode}`}>
      <section className="left-page left-page--illustration">
        <PageVisual view={props.view} onOpenCharacter={props.onOpenCharacter} />
      </section>
      <section className={`right-page right-page--${props.view.page.template}`}>
        <ReadingPage
          side="right"
          entries={entries}
          scrollRef={rightScroll}
          interaction={props.aiInteraction}
          completion={props.view.completion}
          onAcknowledge={props.onAcknowledgeAi}
        />
        <ActionDock {...props} />
      </section>
    </div>
  );
}

function ReadingSpread({
  props,
  mode,
}: {
  readonly props: ScenePageProps;
  readonly mode: SceneLayoutMode;
}) {
  const { entries, leftScroll, rightScroll } = useReadingEntries(props);
  if (mode === 'establishing') {
    return <EstablishingSpread props={props} entries={entries} leftScroll={leftScroll} />;
  }
  if (mode === 'portrait' || mode === 'reference') {
    return (
      <RegisteredIllustrationSpread
        props={props}
        entries={entries}
        rightScroll={rightScroll}
        mode={mode}
      />
    );
  }
  return (
    <WorkbenchSpread
      props={props}
      entries={entries}
      leftScroll={leftScroll}
      rightScroll={rightScroll}
    />
  );
}

export function ScenePage(props: ScenePageProps) {
  useIdlePresence(props);
  const layoutMode = sceneLayoutMode({
    mediaAspectRatio: props.view.page.media?.aspectRatio ?? null,
    freeText: props.view.interaction.freeText !== null,
  });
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
      className={`scene-spread scene-spread--${props.view.page.template} scene-spread--layout-${layoutMode}${turning === null ? '' : ` book-spread--turn-${turning}`}`}
    >
      <SceneToolbar view={props.view} onReturn={props.onReturn} />
      <ReadingSpread props={props} mode={layoutMode} />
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
