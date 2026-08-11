import { useEffect, useRef } from 'react';
import type { Act3WorldEventView, Act3WorldRuntimeView } from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';

function splitEvents(events: readonly Act3WorldEventView[]) {
  if (events.length < 2) return { earlier: [], later: events };
  const weights = events.map(
    (event) => event.text.length + (event.observableAction?.length ?? 0) + 36,
  );
  const target = weights.reduce((total, weight) => total + weight, 0) * 0.46;
  let current = 0;
  let split = 0;
  while (split < events.length - 1 && current + weights[split]! <= target) {
    current += weights[split]!;
    split += 1;
  }
  return { earlier: events.slice(0, split), later: events.slice(split) };
}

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
        <article className={`scene-event scene-event--${event.kind}`} key={event.eventId}>
          <p className="scene-event__speaker">{event.kind === 'player' ? '你' : event.actorName}</p>
          <p>{event.text}</p>
          {event.observableAction !== null && (
            <p className="scene-event__action">{event.observableAction}</p>
          )}
        </article>
      ))}
    </div>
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
    <aside className="scene-status" role="status">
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

function InputDock({
  view,
  busy,
  draft,
  onDraftChange,
  onSubmit,
  onContinue,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onContinue: () => void;
}) {
  const canAct = !busy && !view.paused && !view.completed;
  const canSubmit = canAct && draft.trim().length > 0;
  const submit = () => {
    if (canSubmit) onSubmit();
  };
  return (
    <form
      className="scene-input"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor="worldActionInput">说话或行动</label>
      <textarea
        id="worldActionInput"
        value={draft}
        maxLength={1_000}
        disabled={view.completed}
        placeholder="输入你要说的话，或眼前要做的事"
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className="scene-input__actions">
        <span>{draft.length}/1000</span>
        <button className="secondary-button" type="button" disabled={!canAct} onClick={onContinue}>
          {busy ? '正在推进…' : '继续剧情'}
        </button>
        <button className="primary-button" type="submit" disabled={!canSubmit}>
          发送
        </button>
      </div>
    </form>
  );
}

export function WorldScenePage({
  view,
  busy,
  message,
  draft,
  onDraftChange,
  onSubmit,
  onContinue,
  onPause,
  onResume,
  onRetry,
}: {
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
}) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [view.sceneId]);
  const { earlier, later } = splitEvents(view.events);
  const people = view.relationships
    .filter((relationship) => relationship.present)
    .map((relationship) => relationship.characterName)
    .join('、');
  return (
    <BookFrame label={`当前位置：${view.location.label}`} className="scene-spread">
      <header className="scene-header">
        <div>
          <p>第三幕 · 两顾空山</p>
          <h1 ref={title} id="worldSceneTitle" tabIndex={-1}>
            {view.location.label}
          </h1>
        </div>
        <button
          className={view.paused ? 'primary-button' : 'secondary-button'}
          type="button"
          onClick={view.paused ? onResume : onPause}
        >
          {view.paused ? '继续游戏' : '暂停游戏'}
        </button>
      </header>

      <div className="scene-pages">
        <section className="scene-page scene-page--left">
          <div className="scene-context">
            <p>{view.location.description}</p>
            {people.length > 0 && <p className="scene-context__people">在场：{people}</p>}
          </div>
          <div className="scene-record scene-record--earlier">
            <EventList events={earlier} label="较早的现场记录" />
          </div>
        </section>

        <section className="scene-page scene-page--right">
          <div className="scene-record scene-record--later" aria-live="polite">
            <EventList events={later} label="最近的现场记录" />
            {busy && (
              <p className="scene-thinking" role="status">
                正在接续刚才发生的事…
              </p>
            )}
          </div>
          <SceneStatus view={view} busy={busy} message={message} onRetry={onRetry} />
          <InputDock
            view={view}
            busy={busy}
            draft={draft}
            onDraftChange={onDraftChange}
            onSubmit={onSubmit}
            onContinue={onContinue}
          />
        </section>
      </div>
    </BookFrame>
  );
}
