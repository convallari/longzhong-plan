import { useEffect, useRef, useState, type RefObject } from 'react';
import type {
  Act3WorldEventView,
  Act3WorldRuntimeView,
  Act3WorldScenePresentation,
  CampaignBookPageView,
} from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { BookPageTurner } from './book-page-turner';
import { CampaignSceneVisual } from './campaign-scene-visual';
import { CampaignMiniGameEntry } from './campaign-minigame-entry';
import { GrowthFeedbackMoment, signedGrowthDelta } from './growth-feedback';
import { useLatestStoryAutoScroll } from './world-reading-auto-scroll';
import {
  splitPlayerWorldReadingEntries,
  type WorldReadingFragment,
  type WorldReadingSide,
} from './world-reading-flow-policy';
import type { PlayerInputMode } from '../player-input-mode';
import { canRetrySceneFailure } from '../world-session-automatic-evolution';

type SceneBookPage = Extract<CampaignBookPageView, { readonly kind: 'scene' }>;

function EventList({
  events,
  label,
  revealingEventId,
}: {
  readonly events: readonly WorldReadingFragment<Act3WorldEventView>[];
  readonly label: string;
  readonly revealingEventId: string | null;
}) {
  return (
    <div className="scene-timeline" aria-label={label}>
      {events.map((event) => (
        <article
          className={`scene-lines ${event.actorId === 'player' ? 'scene-lines--player-input' : ''} ${event.eventId === revealingEventId ? 'scene-lines--entering' : 'scene-lines--revealed'}`}
          key={`${event.eventId}:${event.beatIndex}`}
        >
          <p
            className={`scene-line scene-line--${event.lineKind} ${event.speakerName === null ? 'scene-line--unspoken' : 'scene-line--spoken'}`}
          >
            {event.speakerName !== null && (
              <strong>
                {event.speakerName}
                {event.speakerDelivery != null && (
                  <span className="scene-line__delivery">（{event.speakerDelivery}）</span>
                )}
              </strong>
            )}
            <span>{event.text}</span>
          </p>
        </article>
      ))}
    </div>
  );
}

function SceneSidebar({ presentation }: { readonly presentation: Act3WorldScenePresentation }) {
  const people = presentation.presentCharacterNames.join('、');
  const hasSceneFacts = people.length > 0 || presentation.dutyLabel !== null;
  return (
    <aside className="scene-sidebar" aria-label="当前现场摘要">
      <section className="scene-sidebar__section">
        <p>{presentation.observation}</p>
      </section>
      {hasSceneFacts && (
        <div className="scene-sidebar__facts">
          {people.length > 0 && (
            <section className="scene-sidebar__section scene-sidebar__person">
              <span>正在现场</span>
              <strong>{people}</strong>
            </section>
          )}
          {presentation.dutyLabel !== null && (
            <section className="scene-sidebar__section scene-sidebar__duty">
              <span>你现在负责</span>
              <strong>{presentation.dutyLabel}</strong>
            </section>
          )}
        </div>
      )}
    </aside>
  );
}

export function pauseStep(view: Act3WorldRuntimeView): string {
  if (view.action.pendingEvidenceInteractionId !== null) return '这次职责记录';
  if (view.interactionStage === 'awaiting_arbitration') return '这句话';
  if (view.interactionStage === 'awaiting_reactions') return '人物回应';
  return '现场';
}

type SceneStatusTone = 'paused' | 'interrupted' | 'error' | 'success';

function sceneStatusTone(view: Act3WorldRuntimeView, interrupted: boolean): SceneStatusTone {
  if (view.completed) return 'success';
  if (interrupted) return 'interrupted';
  if (view.pauseReason === 'player') return 'paused';
  return 'error';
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
  const interrupted =
    !busy &&
    !view.paused &&
    (view.interactionStage !== null || view.action.pendingEvidenceInteractionId !== null);
  if (!view.paused && message === null && !view.completed && !interrupted) return null;
  const failedBeat = canRetrySceneFailure(view);
  const tone = sceneStatusTone(view, interrupted);
  const title = view.completed
    ? `${view.act.label}已经结束`
    : interrupted
      ? '现场停在这里'
      : failedBeat
        ? `${pauseStep(view)}还没有落定`
        : view.pauseReason === 'player'
          ? '游戏已暂停'
          : '现场停在最后一个有效位置';
  const detail = view.completed
    ? '这一幕的得失已经记下，接下来翻看幕记。'
    : interrupted
      ? (message ?? '刚才的话和已经发生的事都在这里，从这里接着来。')
      : (message ??
        (view.pauseReason === 'player'
          ? '现场和后台推进均已冻结。'
          : '现场停在最后一个已经发生的位置。'));
  return (
    <aside className={`status-message status-message--${tone}`} role="status">
      <strong className="status-message__title">{title}</strong>
      <p className="status-message__detail">{detail}</p>
      {(failedBeat || interrupted) && (
        <p className="status-message__retained">
          刚才的话和已经发生的事都在；这次没能落定的内容不会算作已经发生。
        </p>
      )}
      {(failedBeat || interrupted) && (
        <button className="primary-button" type="button" disabled={busy} onClick={onRetry}>
          {interrupted ? '从这里接着来' : '从这里再试'}
        </button>
      )}
    </aside>
  );
}

type InputDockProps = Pick<
  WorldScenePageProps,
  | 'view'
  | 'busy'
  | 'allowInputWhileBusy'
  | 'draft'
  | 'inputMode'
  | 'onDraftChange'
  | 'onInputModeChange'
  | 'onSubmit'
>;

const INPUT_MODE_OPTIONS: readonly {
  readonly value: PlayerInputMode;
  readonly label: string;
  readonly hint: string;
  readonly description: string;
  readonly placeholder: string;
}[] = [
  {
    value: 'action',
    label: '做',
    hint: '行动',
    description: '写下你准备当场采取的动作；人物会按实际结果回应',
    placeholder: '写下你现在要做什么，以及怎么做。',
  },
  {
    value: 'speech',
    label: '说',
    hint: '发言',
    description: '把你此刻要说的话写出来；当前在场的人都能听见',
    placeholder: '把你此刻要说的话写给在场的人。',
  },
];

function InputDock(props: InputDockProps) {
  const canAct =
    (!props.busy || props.allowInputWhileBusy) && !props.view.paused && !props.view.completed;
  const canIntervene =
    canAct && props.view.action.phase !== 'awaiting_ai' && !props.view.action.canSettle;
  const canSubmit = canIntervene && props.draft.trim().length > 0;
  const submit = () => {
    if (canSubmit) props.onSubmit();
  };
  const interaction = props.view.scenePresentation.interaction;
  const selectedMode = INPUT_MODE_OPTIONS.find((mode) => mode.value === props.inputMode)!;
  return (
    <form
      className="intent-entry"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="intent-composer">
        <p className="intent-composer__legend" aria-hidden="true">
          <strong>轮到你</strong>
          <span>当前选择 · {selectedMode.hint}</span>
        </p>
        <p className="intent-composer__prompt">{interaction.prompt}</p>
        <label className="sr-only" htmlFor="worldActionInput">
          {interaction.label}，当前选择{selectedMode.hint}
        </label>
        <div className="intent-composer__input-row">
          <div className="input-mode-switch" role="group" aria-label="输入方式">
            {INPUT_MODE_OPTIONS.map((mode) => (
              <button
                className="input-mode-switch__button"
                type="button"
                key={mode.value}
                aria-label={`${mode.label}：${mode.description}`}
                aria-pressed={props.inputMode === mode.value}
                disabled={!canIntervene}
                title={mode.description}
                onClick={() => props.onInputModeChange(mode.value)}
              >
                <strong>{mode.label}</strong>
                <span>{mode.hint}</span>
              </button>
            ))}
          </div>
          <textarea
            id="worldActionInput"
            data-player-intent-input
            value={props.draft}
            maxLength={interaction.maxLength}
            disabled={!canIntervene}
            placeholder={
              props.inputMode === 'action' ? selectedMode.placeholder : interaction.placeholder
            }
            onChange={(event) => props.onDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
        </div>
        <div className="intent-composer__action">
          <button className="primary-button composer-action" type="submit" disabled={!canSubmit}>
            {props.inputMode === 'action' ? '在现场采取行动' : interaction.submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

function MetricToolbar({
  view,
  onOpenGoals,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly onOpenGoals: () => void;
}) {
  const latestEvidence = view.recentMetricEvidence.at(-1) ?? null;
  const latestEvidenceId = latestEvidence?.evidenceId ?? null;
  const previousEvidenceId = useRef(latestEvidenceId);
  const [visibleDeltaId, setVisibleDeltaId] = useState<string | null>(null);
  useEffect(() => {
    if (latestEvidenceId === null || previousEvidenceId.current === latestEvidenceId) {
      return;
    }
    previousEvidenceId.current = latestEvidenceId;
    setVisibleDeltaId(latestEvidenceId);
    const timeoutId = window.setTimeout(() => setVisibleDeltaId(null), 3_600);
    return () => window.clearTimeout(timeoutId);
  }, [latestEvidenceId]);
  const visibleEvidence =
    latestEvidence !== null && latestEvidence.evidenceId === visibleDeltaId ? latestEvidence : null;
  return (
    <div className="scene-toolbar-growth-anchor">
      <div className="scene-toolbar-metrics" aria-label="四项亲历指标">
        {view.metrics.map((metric) => {
          const changed = visibleEvidence?.metricId === metric.metricId;
          return (
            <button
              className={`scene-toolbar-metric ${changed ? 'scene-toolbar-metric--changed' : ''}`}
              data-metric={metric.metricId}
              data-tone={
                changed && visibleEvidence.delta < 0 ? 'cost' : changed ? 'advance' : undefined
              }
              type="button"
              key={metric.metricId}
              aria-label={`查看${metric.label} ${metric.value}的变化依据${
                changed ? `，刚刚变化${signedGrowthDelta(visibleEvidence.delta)}` : ''
              }`}
              onClick={onOpenGoals}
            >
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
              {changed && (
                <em className="scene-toolbar-metric__delta" aria-hidden="true">
                  {signedGrowthDelta(visibleEvidence.delta)}
                </em>
              )}
            </button>
          );
        })}
      </div>
      {visibleEvidence !== null && (
        <GrowthFeedbackMoment key={visibleEvidence.evidenceId} evidence={visibleEvidence} />
      )}
    </div>
  );
}

function SceneToolbar({
  view,
  presentation,
  title,
  onPause,
  onResume,
  onOpenGoals,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly presentation: Act3WorldScenePresentation;
  readonly title: RefObject<HTMLHeadingElement | null>;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onOpenGoals: () => void;
}) {
  return (
    <header className="book-toolbar">
      <div className="scene-toolbar-actions">
        <MetricToolbar view={view} onOpenGoals={onOpenGoals} />
        <button
          className="toolbar-button toolbar-button--return"
          type="button"
          onClick={view.paused ? onResume : onPause}
        >
          {view.paused ? '继续游戏' : '暂停游戏'}
        </button>
      </div>
      <div className="scene-heading">
        <h1 ref={title} className="scene-title" id="worldSceneTitle" tabIndex={-1}>
          {presentation.chapterLabel}
        </h1>
      </div>
    </header>
  );
}

function ProgressLine({ label }: { readonly label: string }) {
  return (
    <div className="ai-progress ai-progress--inline" role="status">
      <span className="progress-mark" aria-hidden="true" />
      <p>{label}</p>
    </div>
  );
}

interface WorldScenePageProps {
  readonly view: Act3WorldRuntimeView;
  readonly page: SceneBookPage;
  readonly busy: boolean;
  readonly allowInputWhileBusy: boolean;
  readonly busyLabel: string;
  readonly concealedBeats: { readonly eventId: string; readonly fromIndex: number } | null;
  readonly message: string | null;
  readonly draft: string;
  readonly inputMode: PlayerInputMode;
  readonly side: WorldReadingSide;
  readonly singlePage: boolean;
  readonly onDraftChange: (value: string) => void;
  readonly onInputModeChange: (value: PlayerInputMode) => void;
  readonly onSubmit: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRetry: () => void;
  readonly onOpenGoals: () => void;
  readonly miniGameEnabled: boolean;
  readonly onPlayMiniGame: (container: HTMLElement) => void;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly turning: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

// This component owns one complete book spread so reading position and action position stay atomic.
// eslint-disable-next-line max-lines-per-function
function WorldSceneBook(props: WorldScenePageProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [props.page.pageId]);
  const eventIds = new Set(props.page.eventIds);
  const pageEvents = props.view.events.filter((event) => eventIds.has(event.eventId));
  const readingEntries = splitPlayerWorldReadingEntries(pageEvents, props.concealedBeats);
  const storyScroll = useLatestStoryAutoScroll(readingEntries.length, props.page.interactive);
  const revealingEventId =
    props.busy && props.page.interactive ? (pageEvents.at(-1)?.eventId ?? null) : null;
  return (
    <BookFrame
      label={`当前篇章：${props.page.presentation.chapterLabel}`}
      className={`scene-spread scene-spread--reading-${props.side} scene-spread--visual-${props.page.visual.layout}${props.singlePage ? ' scene-spread--single-interaction' : ''}`}
    >
      <SceneToolbar
        view={props.view}
        presentation={props.page.presentation}
        title={title}
        onPause={props.onPause}
        onResume={props.onResume}
        onOpenGoals={props.onOpenGoals}
      />
      <div className="scene-workbench">
        <div className="scene-visual-region">
          <CampaignSceneVisual visual={props.page.visual} background />
        </div>
        <section className="left-page left-page--workbench scene-record-page">
          <p className="eyebrow scene-record-heading">现场记录</p>
          <div className="page-story-viewport page-story-viewport--left">
            <div
              ref={storyScroll}
              className="page-story page-story--left story-scroll"
              aria-live="polite"
            >
              <EventList
                events={readingEntries}
                label="左页连续的现场记录"
                revealingEventId={revealingEventId}
              />
              {props.busy && props.page.interactive && <ProgressLine label={props.busyLabel} />}
            </div>
          </div>
        </section>
        <section className="right-page right-page--workbench scene-action-page">
          <section className="scene-current" aria-labelledby="sceneCurrentHeading">
            <p className="eyebrow scene-current__heading" id="sceneCurrentHeading">
              此刻所见
            </p>
            <div
              className={`scene-current__body${props.view.miniGame !== null ? ' scene-current__body--with-minigame' : ''}`}
            >
              <SceneSidebar presentation={props.page.presentation} />
              {props.view.miniGame !== null && (
                <CampaignMiniGameEntry
                  miniGame={props.view.miniGame}
                  enabled={props.miniGameEnabled}
                  busy={props.busy}
                  onPlay={props.onPlayMiniGame}
                />
              )}
            </div>
          </section>
          {props.page.interactive && (
            <div className="action-dock">
              <SceneStatus
                view={props.view}
                busy={props.busy}
                message={props.message}
                onRetry={props.onRetry}
              />
              {!props.view.paused && !props.view.completed && (
                <InputDock
                  view={props.view}
                  busy={props.busy}
                  allowInputWhileBusy={props.allowInputWhileBusy}
                  draft={props.draft}
                  inputMode={props.inputMode}
                  onDraftChange={props.onDraftChange}
                  onInputModeChange={props.onInputModeChange}
                  onSubmit={props.onSubmit}
                />
              )}
            </div>
          )}
        </section>
      </div>
      <BookPageTurner
        folio={props.page.folio}
        singlePage={props.singlePage}
        singleSide={props.side}
        canPrevious={props.canPrevious}
        canNext={props.canNext}
        turning={props.turning}
        onPrevious={props.onPrevious}
        onNext={props.onNext}
      />
    </BookFrame>
  );
}

export function WorldScenePage(props: WorldScenePageProps) {
  return <WorldSceneBook key={props.page.pageId} {...props} />;
}
