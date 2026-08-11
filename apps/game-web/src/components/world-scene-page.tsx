import { useEffect, useRef, type RefObject } from 'react';
import type {
  Act3WorldEventView,
  Act3WorldRuntimeView,
  Act3WorldScenePresentation,
} from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { splitWorldEventsByLeftCapacity } from './world-reading-flow-policy';

function EventList({
  events,
  label,
}: {
  readonly events: readonly Act3WorldEventView[];
  readonly label: string;
}) {
  return (
    <div className="scene-timeline" aria-label={label}>
      {events.map((event) => (
        <article className="scene-lines scene-lines--revealed" key={event.eventId}>
          <p
            className={`scene-line scene-line--${event.lineKind} ${event.speakerName === null ? 'scene-line--unspoken' : 'scene-line--spoken'}`}
          >
            {event.speakerName !== null && <strong>{event.speakerName}</strong>}
            <span>{event.text}</span>
          </p>
          {event.observableAction !== null && (
            <p className="scene-line scene-line--narration scene-line--unspoken">
              <span>{event.observableAction}</span>
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

function SceneSidebar({ presentation }: { readonly presentation: Act3WorldScenePresentation }) {
  const people = presentation.presentCharacterNames.join('、');
  return (
    <aside className="scene-sidebar" aria-label="当前现场摘要">
      <p className="scene-sidebar__position">{presentation.progressLabel}</p>
      <section className="scene-sidebar__section">
        <p className="eyebrow">此刻所见</p>
        <p>{presentation.observation}</p>
      </section>
      {people.length > 0 && (
        <section className="scene-sidebar__section scene-sidebar__person">
          <span>正在现场</span>
          <strong>{people}</strong>
        </section>
      )}
      <section className="scene-sidebar__section">
        <span>眼下要紧</span>
        <strong>{presentation.objectiveLabel}</strong>
      </section>
      {presentation.dutyLabel !== null && (
        <section className="scene-sidebar__section scene-sidebar__duty">
          <span>手上职责</span>
          <strong>{presentation.dutyLabel}</strong>
        </section>
      )}
    </aside>
  );
}

function pauseMessage(view: Act3WorldRuntimeView): string {
  if (view.pauseReason === 'player') return '游戏已暂停，现场和后台推进均已冻结。';
  if (view.pauseReason === 'ai_failure') {
    return '真实 AI 推演连续失败，已停在最后一个有效状态；你的原话仍在记录中。';
  }
  return '刚才的事件没有通过世界规则，现场没有被改写。';
}

function SceneStatus({
  view,
  busy,
  message,
  onRetry,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly onRetry: () => void;
}) {
  if (!view.paused && message === null && !view.completed) return null;
  return (
    <aside className="status-message status-message--error" role="status">
      <p>{view.completed ? '刘备已经决定择日第三顾，第三幕在此收束。' : pauseMessage(view)}</p>
      {message !== null && <p>{message}</p>}
      {view.pauseReason === 'ai_failure' && (
        <button className="primary-button" type="button" disabled={busy} onClick={onRetry}>
          重试推演
        </button>
      )}
    </aside>
  );
}

interface InputDockProps {
  readonly presentation: Act3WorldScenePresentation;
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onContinue: () => void;
}

function InputDock(props: InputDockProps) {
  const canAct = !props.busy && !props.view.paused && !props.view.completed;
  const canSubmit = canAct && props.draft.trim().length > 0;
  const submit = () => {
    if (canSubmit) props.onSubmit();
  };
  const interaction = props.presentation.interaction;
  return (
    <form
      className="intent-entry"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="intent-composer">
        <label htmlFor="worldActionInput">{interaction.label}</label>
        <p className="intent-composer__prompt">{interaction.prompt}</p>
        <textarea
          id="worldActionInput"
          value={props.draft}
          maxLength={interaction.maxLength}
          disabled={props.view.completed}
          placeholder={interaction.placeholder}
          onChange={(event) => props.onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className="draft-meta">
          <span>
            {props.draft.length}/{interaction.maxLength}
          </span>
          <button className="secondary-button composer-action" type="submit" disabled={!canSubmit}>
            {interaction.submitLabel}
          </button>
        </div>
      </div>
      <div className="intent-options" aria-label="当前可执行动作">
        <button
          className="intent-option intent-option--continue"
          type="button"
          disabled={!canAct}
          onClick={props.onContinue}
        >
          <strong>{props.busy ? '正在推进…' : interaction.continueLabel}</strong>
          <small>{interaction.continueSummary}</small>
        </button>
      </div>
    </form>
  );
}

function PageTurner({ folio }: Pick<Act3WorldScenePresentation, 'folio'>) {
  return (
    <nav className="page-turner" aria-label="当前场景分页">
      <button className="page-turn page-turn--previous" type="button" disabled>
        <span aria-hidden="true">←</span> 上一页
      </button>
      <span className="page-folio page-folio--left" aria-label={`左页，第 ${folio.left} 页`}>
        {folio.left}
      </span>
      <span className="page-folio page-folio--right" aria-label={`右页，第 ${folio.right} 页`}>
        {folio.right}
      </span>
      <button className="page-turn page-turn--next" type="button" disabled>
        下一页 <span aria-hidden="true">→</span>
      </button>
    </nav>
  );
}

function SceneToolbar({
  view,
  title,
  onPause,
  onResume,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly title: RefObject<HTMLHeadingElement | null>;
  readonly onPause: () => void;
  readonly onResume: () => void;
}) {
  const presentation = view.scenePresentation;
  return (
    <header className="book-toolbar">
      <button
        className="toolbar-button toolbar-button--return"
        type="button"
        onClick={view.paused ? onResume : onPause}
      >
        {view.paused ? '继续游戏' : '暂停游戏'}
      </button>
      <div className="scene-heading">
        <span>{presentation.chapterLabel}</span>
        <h1 ref={title} className="scene-title" id="worldSceneTitle" tabIndex={-1}>
          {presentation.title}
        </h1>
      </div>
    </header>
  );
}

function ProgressLine() {
  return (
    <div className="ai-progress ai-progress--inline" role="status">
      <span className="progress-mark" aria-hidden="true" />
      <p>正在接续刚才发生的事…</p>
    </div>
  );
}

interface WorldScenePageProps {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onContinue: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRetry: () => void;
}

export function WorldScenePage(props: WorldScenePageProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [props.view.sceneId]);
  const { left, right } = splitWorldEventsByLeftCapacity(props.view.events);
  const presentation = props.view.scenePresentation;
  return (
    <BookFrame label={`当前位置：${presentation.title}`} className="scene-spread">
      <SceneToolbar
        view={props.view}
        title={title}
        onPause={props.onPause}
        onResume={props.onResume}
      />
      <div className="scene-workbench">
        <section className="left-page left-page--workbench">
          <SceneSidebar presentation={presentation} />
          <div className="page-story page-story--left story-scroll" aria-live="polite">
            <EventList events={left} label="左页现场记录" />
            {props.busy && right.length === 0 && <ProgressLine />}
          </div>
        </section>
        <section className="right-page right-page--workbench">
          <div className="page-story page-story--right story-scroll" aria-live="polite">
            <EventList events={right} label="右页续写的现场记录" />
            {props.busy && right.length > 0 && <ProgressLine />}
          </div>
          <div className="action-dock">
            <SceneStatus
              view={props.view}
              busy={props.busy}
              message={props.message}
              onRetry={props.onRetry}
            />
            <InputDock
              presentation={presentation}
              view={props.view}
              busy={props.busy}
              draft={props.draft}
              onDraftChange={props.onDraftChange}
              onSubmit={props.onSubmit}
              onContinue={props.onContinue}
            />
          </div>
        </section>
      </div>
      <PageTurner folio={presentation.folio} />
    </BookFrame>
  );
}
