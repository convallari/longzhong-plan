import { useEffect, useRef } from 'react';
import type { Act3WorldRuntimeView } from '@longzhong/game-runtime';

import { BookDecorations } from './book-frame';

function formatWorldTime(timeMs: number): string {
  const totalSeconds = Math.floor(timeMs / 1_000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
}

function pauseMessage(view: Act3WorldRuntimeView): string {
  if (!view.paused) return '';
  if (view.pauseReason === 'player') return '世界已由你暂停。现场、时钟和人物决定都不会继续。';
  if (view.pauseReason === 'ai_failure') {
    return '推演连续失败，世界已停在最后一个有效状态。你的原话仍在记录中。';
  }
  return '一项事件没有通过世界规则，现场未被改写。';
}

function WorldHeader({
  view,
  onPause,
  onResume,
  onOpenSystem,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onOpenSystem: () => void;
}) {
  const time = formatWorldTime(view.simulationTimeMs);
  return (
    <header className="world-scene-header">
      <div>
        <p className="eyebrow">第三幕 · 两顾空山</p>
        <h1 id="worldSceneTitle">{view.location.label}</h1>
      </div>
      <div className="world-clock" aria-label={`现场时间 ${time}`}>
        <span>现场时间</span>
        <strong>{time}</strong>
      </div>
      <button className="text-button" type="button" onClick={onOpenSystem}>
        系统
      </button>
      <button
        className={view.paused ? 'primary-button' : 'secondary-button'}
        type="button"
        onClick={view.paused ? onResume : onPause}
      >
        {view.paused ? '恢复现场' : '暂停世界'}
      </button>
    </header>
  );
}

function WorldContinuity({
  view,
  busy,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
}) {
  const timeline = useRef<HTMLDivElement>(null);
  useEffect(() => {
    timeline.current?.scrollTo({ top: timeline.current.scrollHeight, behavior: 'smooth' });
  }, [view.events.length]);
  return (
    <section className="world-continuity" aria-label="连续现场记录">
      <div className="world-location-card">
        <p className="eyebrow">此刻所见</p>
        <p>{view.location.description}</p>
      </div>
      <div className="world-timeline" ref={timeline} aria-live="polite">
        <article className="world-event world-event--environment">
          <div className="world-event__marker" aria-hidden="true" />
          <div>
            <p className="eyebrow">环境 · {view.location.label}</p>
            <p>{view.location.description}</p>
          </div>
        </article>
        {view.events.map((event) => (
          <article className={`world-event world-event--${event.kind}`} key={event.eventId}>
            <div className="world-event__marker" aria-hidden="true" />
            <div>
              <p className="world-event__speaker">
                {event.kind === 'player' ? '你说 / 你做' : event.actorName}
              </p>
              <p>{event.text}</p>
              {event.observableAction !== null && (
                <p className="world-event__action">{event.observableAction}</p>
              )}
            </div>
          </article>
        ))}
        {busy && (
          <p className="world-thinking" role="status">
            现场人物正在依据刚才发生的事作出判断…
          </p>
        )}
      </div>
    </section>
  );
}

function WorldStatus({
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
    <aside className="world-status-panel" role="status">
      <p>
        {view.completed
          ? '刘备已经决定择日第三顾。第三幕在这里收束，不会擅自进入下一幕。'
          : pauseMessage(view)}
      </p>
      {message !== null && <p>{message}</p>}
      {view.pauseReason === 'ai_failure' && (
        <button className="primary-button" type="button" disabled={busy} onClick={onRetry}>
          重试刚才的现场推演
        </button>
      )}
    </aside>
  );
}

function WorldInputDock({
  view,
  busy,
  draft,
  onDraftChange,
  onSubmit,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
}) {
  const canSubmit = !busy && !view.paused && draft.trim().length > 0 && !view.completed;
  const submit = () => {
    if (canSubmit) onSubmit();
  };
  return (
    <form
      className="world-input-dock"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <label htmlFor="worldActionInput">你现在说什么，或准备做什么？</label>
      <textarea
        id="worldActionInput"
        value={draft}
        maxLength={1_000}
        disabled={view.completed}
        placeholder="直接说出你的话，或描述一个眼前可执行的行动。人物会按自己知道的事理解，不会把表达自动当成已完成事实。"
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div>
        <span>{draft.length}/1000</span>
        <button className="primary-button" type="submit" disabled={!canSubmit}>
          {busy ? '现场正在回应…' : '带入现场'}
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
  onPause,
  onResume,
  onRetry,
  onOpenSystem,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRetry: () => void;
  readonly onOpenSystem: () => void;
}) {
  return (
    <main className="book-stage" aria-labelledby="worldSceneTitle" aria-busy={busy}>
      <section className="book-spread world-scene-spread">
        <BookDecorations />
        <WorldHeader
          view={view}
          onPause={onPause}
          onResume={onResume}
          onOpenSystem={onOpenSystem}
        />
        <WorldContinuity view={view} busy={busy} />
        <WorldStatus view={view} busy={busy} message={message} onRetry={onRetry} />
        <WorldInputDock
          view={view}
          busy={busy}
          draft={draft}
          onDraftChange={onDraftChange}
          onSubmit={onSubmit}
        />
      </section>
    </main>
  );
}
