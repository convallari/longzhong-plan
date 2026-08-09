import { useEffect, useRef } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../use-game-web-session';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { PageVisual } from './page-visual';
import { visiblePageTurns } from './player-interaction-policy';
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
      <p className="role-chip">{view.roleLabel ?? '随行之人'}</p>
    </header>
  );
}

function StoryPanel({
  view,
  suppressRecentFeedback,
}: Pick<ScenePageProps, 'view' | 'suppressRecentFeedback'>) {
  const storyScroll = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (storyScroll.current !== null) {
      storyScroll.current.scrollTop = storyScroll.current.scrollHeight;
    }
  }, [suppressRecentFeedback, view.pagination.spreadId, view.sequence]);
  return (
    <div ref={storyScroll} className="story-scroll" tabIndex={0}>
      {!suppressRecentFeedback && view.recentFeedbackLines.length > 0 && (
        <section className="feedback-block" aria-label="刚刚发生">
          <p className="eyebrow">刚刚发生</p>
          <SceneLines lines={view.recentFeedbackLines} />
        </section>
      )}
      <SceneLines lines={view.lines} />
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
}: Pick<ScenePageProps, 'view' | 'busy' | 'onTurnPage'>) {
  const turns = visiblePageTurns(view.pagination);
  if (!turns.show) return null;
  return (
    <nav className="page-turner" aria-label="当前场景分页">
      {turns.previous ? (
        <button
          className="page-turn page-turn--previous"
          type="button"
          disabled={busy}
          onClick={() => onTurnPage('previous')}
        >
          上一页
        </button>
      ) : (
        <span aria-hidden="true" />
      )}
      <span>
        第 {view.pagination.index + 1} / {view.pagination.count} 页
      </span>
      {turns.next ? (
        <button
          className="page-turn page-turn--next"
          type="button"
          disabled={busy}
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

function OpeningSpread(props: ScenePageProps) {
  const transientReaction =
    props.aiInteraction.kind === 'complete' ? props.aiInteraction.observableReaction : null;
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
    props.aiInteraction.kind === 'complete' ? props.aiInteraction.observableReaction : null;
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
  return (
    <BookFrame
      label={`当前位置：${props.view.sceneTitle}`}
      className={`scene-spread scene-spread--${props.view.page.template}`}
    >
      <SceneToolbar view={props.view} onReturn={props.onReturn} />
      {props.view.page.template === 'opening' ? (
        <OpeningSpread {...props} />
      ) : (
        <StandardSpread {...props} />
      )}
      <PageTurner view={props.view} busy={props.busy} onTurnPage={props.onTurnPage} />
    </BookFrame>
  );
}
