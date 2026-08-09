import { useEffect, useRef } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import type { GameWebAiInteraction } from '../use-game-web-session';
import { AiDialogue } from './ai-dialogue';
import { BookFrame } from './book-frame';
import { PageVisual } from './page-visual';
import { SceneLines } from './scene-lines';
import { TabRail } from './tab-rail';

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
  readonly onConfirmIntent: () => void;
  readonly onCancelAi: () => void;
  readonly onAcknowledgeAi: () => void;
  readonly onRetry: () => void;
  readonly onOpenDuties: () => void;
  readonly onOpenRecap: () => void;
  readonly onOpenSystem: () => void;
  readonly onReturn: () => void;
}
function OptionList({
  options,
  busy,
  onSelectOption,
}: Pick<ScenePageProps, 'busy' | 'onSelectOption'> & {
  readonly options: readonly FirstSliceRuntimeOption[];
}) {
  const single = options.length === 1;
  return (
    <div className={`option-list ${single ? 'option-list--single' : ''}`} aria-label="可选行动">
      {options.map((option, index) => (
        <button
          className={single ? 'choice-button choice-button--primary' : 'choice-button'}
          type="button"
          key={option.actionId}
          disabled={busy}
          onClick={() => onSelectOption(option)}
        >
          {!single && (
            <span className="choice-number" aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
          )}
          <span className="choice-copy">
            <strong>{option.label}</strong>
            {option.summary !== null && <small>{option.summary}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}

function SceneToolbar({ view, onReturn }: Pick<ScenePageProps, 'view' | 'onReturn'>) {
  const sceneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    sceneTitle.current?.focus();
  }, [view.sequence]);
  return (
    <header className="book-toolbar">
      <button className="toolbar-button toolbar-button--return" type="button" onClick={onReturn}>
        <span aria-hidden="true">←</span> 章节目录
      </button>
      <div className="scene-heading">
        <span>{view.page.progressLabel ?? '章一 · 新野'}</span>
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
  return (
    <div className="story-scroll" tabIndex={0}>
      {!suppressRecentFeedback && view.recentFeedbackLines.length > 0 && (
        <section className="feedback-block" aria-label="刚刚发生">
          <p className="eyebrow">刚刚发生</p>
          <SceneLines lines={view.recentFeedbackLines} />
        </section>
      )}
      <SceneLines lines={view.lines} />
      {view.completion !== null && (
        <section className="completion-card" aria-labelledby="completionTitle">
          <p className="eyebrow">本段完成</p>
          <h2 id="completionTitle">第三顾随行已经记入册中</h2>
          <p>进度已写入本地自动存档，可以安全回到章节目录。</p>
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
          重试同一次保存
        </button>
      )}
    </div>
  );
}

function ActionDock(props: ScenePageProps) {
  const hasAiSession = props.aiInteraction.kind !== 'idle';
  const isDialogueEntry = props.view.freeText !== null || hasAiSession;
  return (
    <div className={`action-dock action-dock--${props.view.page.template}`}>
      <SaveError {...props} />
      {props.view.completion !== null ? (
        <button
          className="primary-button completion-action"
          disabled={props.busy}
          onClick={props.onReturn}
        >
          返回章节目录
        </button>
      ) : isDialogueEntry ? (
        <AiDialogue
          view={props.view}
          interaction={props.aiInteraction}
          capability={props.aiCapability}
          busy={props.busy}
          retryAvailable={props.retryAvailable}
          draft={props.draft}
          onDraftChange={props.onDraftChange}
          onSelectOption={props.onSelectOption}
          onClassifyDraft={props.onClassifyDraft}
          onConfirmIntent={props.onConfirmIntent}
          onCancelAi={props.onCancelAi}
          onAcknowledgeAi={props.onAcknowledgeAi}
        />
      ) : (
        <OptionList
          options={props.view.options}
          busy={props.busy}
          onSelectOption={props.onSelectOption}
        />
      )}
    </div>
  );
}

function OpeningSpread(props: ScenePageProps) {
  return (
    <section className="opening-layout">
      <PageVisual view={props.view} />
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
  return (
    <>
      <PageVisual view={props.view} />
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
      label={`当前场景：${props.view.sceneTitle}`}
      className={`scene-spread scene-spread--${props.view.page.template}`}
    >
      <SceneToolbar view={props.view} onReturn={props.onReturn} />
      {props.view.page.template === 'opening' ? (
        <OpeningSpread {...props} />
      ) : (
        <StandardSpread {...props} />
      )}
      <TabRail
        onOpenDuties={props.onOpenDuties}
        onOpenRecap={props.onOpenRecap}
        onOpenSystem={props.onOpenSystem}
      />
    </BookFrame>
  );
}
