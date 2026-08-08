import { useEffect, useRef } from 'react';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import { SceneLines } from './scene-lines';

interface ScenePageProps {
  readonly view: FirstSliceRuntimeView;
  readonly busy: boolean;
  readonly message: string | null;
  readonly retryAvailable: boolean;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onChoose: (option: FirstSliceRuntimeOption) => void;
  readonly onRetry: () => void;
  readonly onOpenDuties: () => void;
  readonly onOpenRecap: () => void;
  readonly onOpenSystem: () => void;
  readonly onReturn: () => void;
}

function completionText(view: FirstSliceRuntimeView): string | null {
  return view.completion === null ? null : '本段经历已经完成，进度已写入本地自动存档。';
}

function OptionList({
  options,
  busy,
  onChoose,
}: {
  readonly options: readonly FirstSliceRuntimeOption[];
  readonly busy: boolean;
  readonly onChoose: (option: FirstSliceRuntimeOption) => void;
}) {
  const single = options.length === 1;
  return (
    <div className="option-list" aria-label="可选行动">
      {options.map((option) => (
        <button
          className={single ? 'choice-button choice-button--primary' : 'choice-button'}
          type="button"
          key={option.actionId}
          disabled={busy}
          onClick={() => onChoose(option)}
        >
          <span>{option.label}</span>
          {option.summary !== null && <small>{option.summary}</small>}
        </button>
      ))}
    </div>
  );
}

function SceneToolbar({
  view,
  onReturn,
  onOpenDuties,
  onOpenRecap,
  onOpenSystem,
}: Pick<ScenePageProps, 'view' | 'onReturn' | 'onOpenDuties' | 'onOpenRecap' | 'onOpenSystem'>) {
  const sceneTitle = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    sceneTitle.current?.focus();
  }, [view.sequence]);
  return (
    <header className="book-toolbar">
      <button className="toolbar-button" type="button" onClick={onReturn}>
        ← 章节目录
      </button>
      <div className="scene-heading" aria-live="polite">
        <span>章一 · 新野</span>
        <h1 ref={sceneTitle} className="scene-title" tabIndex={-1}>
          {view.sceneTitle}
        </h1>
      </div>
      <nav className="book-tools" aria-label="书册工具">
        <button className="toolbar-button" type="button" onClick={onOpenDuties}>
          当前职责
        </button>
        <button className="toolbar-button" type="button" onClick={onOpenRecap}>
          前情
        </button>
        <button className="toolbar-button" type="button" onClick={onOpenSystem}>
          存档与退出
        </button>
      </nav>
    </header>
  );
}

function SceneAtmosphere({ view }: Pick<ScenePageProps, 'view'>) {
  return (
    <section className="left-page" aria-label="场景氛围">
      <div className="scene-mark" aria-hidden="true">
        <span>隆</span>
        <span>中</span>
      </div>
      <div className="context-card">
        <p className="eyebrow">你此刻的身份</p>
        <h2>{view.roleLabel ?? '随行之人'}</h2>
        <p>{view.activeDuties[0]?.summary ?? '眼前没有新增职责，先看清正在发生的事。'}</p>
      </div>
      <p className="autosave-note">每次有效行动都会先写入本地自动存档，再更新画面。</p>
    </section>
  );
}

function DraftField(props: Pick<ScenePageProps, 'view' | 'busy' | 'draft' | 'onDraftChange'>) {
  if (props.view.freeText === null) return null;
  const limit = Math.min(props.view.freeText.maxLength, 280);
  return (
    <div className="draft-field">
      <label htmlFor="playerDraft">自由表达草稿</label>
      <textarea
        id="playerDraft"
        value={props.draft}
        maxLength={limit}
        disabled={props.busy}
        aria-describedby="playerDraftHelp playerDraftCount"
        onChange={(event) => props.onDraftChange(event.target.value)}
      />
      <div className="draft-meta">
        <span id="playerDraftHelp">离线版不发送、不存档；请从下方选择最接近的意思继续。</span>
        <span id="playerDraftCount">
          {props.draft.length}/{limit}
        </span>
      </div>
    </div>
  );
}

function ActionDock(props: ScenePageProps) {
  const completion = completionText(props.view);
  return (
    <div className="action-dock">
      {props.message !== null && (
        <div className="status-message status-message--error" role="alert">
          <span>{props.message}</span>
          {props.retryAvailable && (
            <button
              className="text-button"
              type="button"
              disabled={props.busy}
              onClick={props.onRetry}
            >
              以同一次行动重试保存
            </button>
          )}
        </div>
      )}
      <DraftField {...props} />
      {completion === null ? (
        <OptionList options={props.view.options} busy={props.busy} onChoose={props.onChoose} />
      ) : (
        <button
          className="primary-button completion-action"
          disabled={props.busy}
          onClick={props.onReturn}
        >
          返回章节目录
        </button>
      )}
    </div>
  );
}

function StoryPanel({ view }: Pick<ScenePageProps, 'view'>) {
  const completion = completionText(view);
  return (
    <div className="story-scroll" tabIndex={0}>
      {view.recentFeedbackLines.length > 0 && (
        <section className="feedback-block" aria-label="刚刚发生">
          <p className="eyebrow">刚刚发生</p>
          <SceneLines lines={view.recentFeedbackLines} />
        </section>
      )}
      <SceneLines lines={view.lines} />
      {completion !== null && <p className="completion-card">{completion}</p>}
    </div>
  );
}

export function ScenePage(props: ScenePageProps) {
  return (
    <main className="book-stage">
      <section
        className="book-spread scene-spread"
        aria-label={`当前场景：${props.view.sceneTitle}`}
      >
        <SceneToolbar {...props} />
        <SceneAtmosphere view={props.view} />
        <section className="right-page">
          <StoryPanel view={props.view} />
          <ActionDock {...props} />
        </section>
      </section>
    </main>
  );
}
