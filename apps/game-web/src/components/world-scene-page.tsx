import { useEffect, useRef, type RefObject } from 'react';
import type { Act3WorldEventView, Act3WorldRuntimeView } from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { splitWorldEventsByLeftCapacity } from './world-reading-flow-policy';

const DUTY_LABELS: Readonly<Record<string, string>> = {
  'duty.act3.retinue-preparation': '随行准备与亲卫照应',
};

function eventPresentation(event: Act3WorldEventView): {
  readonly speaker: string | null;
  readonly kind: 'dialogue' | 'narration';
} {
  if (event.kind === 'player') return { speaker: '我', kind: 'dialogue' };
  if (event.kind === 'character') return { speaker: event.actorName, kind: 'dialogue' };
  return { speaker: null, kind: 'narration' };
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
      {events.map((event) => {
        const presentation = eventPresentation(event);
        return (
          <article className="world-event" key={event.eventId}>
            <p
              className={`scene-line scene-line--${presentation.kind} ${presentation.speaker === null ? 'scene-line--unspoken' : 'scene-line--spoken'}`}
            >
              {presentation.speaker !== null && <strong>{presentation.speaker}</strong>}
              <span>{event.text}</span>
            </p>
            {event.observableAction !== null && (
              <p className="scene-line scene-line--narration scene-line--unspoken">
                <span>{event.observableAction}</span>
              </p>
            )}
          </article>
        );
      })}
    </div>
  );
}

function progressLabel(view: Act3WorldRuntimeView): string {
  const firstComplete = view.satisfiedAttractorIds.includes('attractor.act3.first-visit-absence');
  const secondComplete = view.satisfiedAttractorIds.includes('attractor.act3.second-visit-absence');
  if (secondComplete) return '二顾 · 归途';
  if (firstComplete) return '二顾 · 隆中';
  return view.location.locationId === 'location.act3.xinye-residence'
    ? '一顾 · 准备'
    : '一顾 · 隆中';
}

function currentObjective(view: Act3WorldRuntimeView): string {
  if (view.completed) return '择日第三顾';
  if (view.satisfiedAttractorIds.includes('attractor.act3.liu-bei-letter')) {
    return '妥善收束第二次求访';
  }
  if (view.satisfiedAttractorIds.includes('attractor.act3.second-visit-absence')) {
    return '由刘备亲笔留书';
  }
  if (view.satisfiedAttractorIds.includes('attractor.act3.first-visit-absence')) {
    return '完成第二次求访';
  }
  return '完成第一次求访';
}

function SceneSidebar({
  view,
  people,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly people: string;
}) {
  const dutyId = view.dutyIds[0];
  return (
    <aside className="scene-sidebar" aria-label="当前现场摘要">
      <p className="scene-sidebar__position">{progressLabel(view)}</p>
      <section className="scene-sidebar__section">
        <p className="eyebrow">此刻所见</p>
        <p>{view.location.description}</p>
      </section>
      {people.length > 0 && (
        <section className="scene-sidebar__section scene-sidebar__person">
          <span>正在现场</span>
          <strong>{people}</strong>
        </section>
      )}
      <section className="scene-sidebar__section">
        <span>眼下要紧</span>
        <strong>{currentObjective(view)}</strong>
      </section>
      {dutyId !== undefined && (
        <section className="scene-sidebar__section scene-sidebar__duty">
          <span>手上职责</span>
          <strong>{DUTY_LABELS[dutyId] ?? '随行亲卫职责'}</strong>
        </section>
      )}
    </aside>
  );
}

function presentPeople(view: Act3WorldRuntimeView): string {
  return view.relationships
    .filter((relationship) => relationship.present)
    .map((relationship) => relationship.characterName)
    .join('、');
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
      className="intent-entry"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="intent-composer">
        <label htmlFor="worldActionInput">直接介入</label>
        <p className="intent-composer__prompt">
          直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。
        </p>
        <textarea
          id="worldActionInput"
          value={draft}
          maxLength={1_000}
          disabled={view.completed}
          placeholder="直接说一句话、问一个问题，或写下此刻准备采取的行动。"
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              submit();
            }
          }}
        />
        <div className="draft-meta">
          <span>{draft.length}/1000</span>
          <button className="secondary-button composer-action" type="submit" disabled={!canSubmit}>
            介入现场
          </button>
        </div>
      </div>
      <div className="intent-options" aria-label="当前可执行动作">
        <button
          className="intent-option intent-option--continue"
          type="button"
          disabled={!canAct}
          onClick={onContinue}
        >
          <strong>{busy ? '正在推进…' : '继续剧情'}</strong>
          <small>推进眼前的现场。</small>
        </button>
      </div>
    </form>
  );
}

function PageTurner() {
  return (
    <nav className="page-turner" aria-label="当前场景分页">
      <button className="page-turn page-turn--previous" type="button" disabled>
        <span aria-hidden="true">←</span> 上一页
      </button>
      <span className="page-folio page-folio--left" aria-label="左页，第 2 页">
        2
      </span>
      <span className="page-folio page-folio--right" aria-label="右页，第 3 页">
        3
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
        <span>第三幕 · 两顾空山</span>
        <h1 ref={title} className="scene-title" id="worldSceneTitle" tabIndex={-1}>
          {view.location.label}
        </h1>
      </div>
    </header>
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
  const { left, right } = splitWorldEventsByLeftCapacity(view.events);
  const people = presentPeople(view);
  return (
    <BookFrame label={`当前位置：${view.location.label}`} className="scene-spread">
      <SceneToolbar view={view} title={title} onPause={onPause} onResume={onResume} />

      <div className="scene-workbench">
        <section className="left-page left-page--workbench">
          <SceneSidebar view={view} people={people} />
          <div className="page-story page-story--left story-scroll" aria-live="polite">
            <EventList events={left} label="左页现场记录" />
            {busy && right.length === 0 && (
              <p className="scene-thinking" role="status">
                正在接续刚才发生的事…
              </p>
            )}
          </div>
        </section>

        <section className="right-page right-page--workbench">
          <div className="page-story page-story--right story-scroll" aria-live="polite">
            <EventList events={right} label="右页续写的现场记录" />
            {busy && right.length > 0 && (
              <p className="scene-thinking" role="status">
                正在接续刚才发生的事…
              </p>
            )}
          </div>
          <div className="action-dock">
            <SceneStatus view={view} busy={busy} message={message} onRetry={onRetry} />
            <InputDock
              view={view}
              busy={busy}
              draft={draft}
              onDraftChange={onDraftChange}
              onSubmit={onSubmit}
              onContinue={onContinue}
            />
          </div>
        </section>
      </div>
      <PageTurner />
    </BookFrame>
  );
}
