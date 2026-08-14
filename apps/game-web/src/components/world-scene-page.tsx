import { useEffect, useRef, useState, type RefObject } from 'react';
import type {
  Act3WorldEventView,
  Act3WorldRuntimeView,
  Act3WorldScenePresentation,
} from '@longzhong/game-runtime';

import { BookFrame } from './book-frame';
import { CampaignSceneMedia } from './campaign-scene-media';
import {
  moveWorldReadingPosition,
  paginateWorldEvents,
  presentationForReadingPosition,
  splitWorldReadingEntries,
  type WorldReadingFragment,
  type WorldReadingSide,
} from './world-reading-flow-policy';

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
          className={`scene-lines ${event.eventId === revealingEventId ? 'scene-lines--entering' : 'scene-lines--revealed'}`}
          key={`${event.eventId}:${event.beatIndex}`}
        >
          <p
            className={`scene-line scene-line--${event.lineKind} ${event.speakerName === null ? 'scene-line--unspoken' : 'scene-line--spoken'}`}
          >
            {event.speakerName !== null && <strong>{event.speakerName}</strong>}
            <span>{event.text}</span>
          </p>
        </article>
      ))}
    </div>
  );
}

function SceneSidebar({
  presentation,
  view,
}: {
  readonly presentation: Act3WorldScenePresentation;
  readonly view: Act3WorldRuntimeView;
}) {
  const people = presentation.presentCharacterNames.join('、');
  const sceneTotal = Math.max(1, view.act.sceneTotal);
  const sceneProgress = view.action.canSettle
    ? sceneTotal
    : Math.min(sceneTotal, view.act.sceneIndex + 1);
  return (
    <aside className="scene-sidebar" aria-label="当前现场摘要">
      <CampaignSceneMedia view={view} />
      <p className="scene-sidebar__position">{presentation.progressLabel}</p>
      <progress
        className="scene-sidebar__progress"
        aria-label="本幕现场进展"
        value={sceneProgress}
        max={sceneTotal}
      />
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
        <strong>{view.action.objective}</strong>
      </section>
      <section className="scene-sidebar__section scene-sidebar__duty">
        <span>职责边界</span>
        <strong>{view.action.dutyBoundary}</strong>
      </section>
    </aside>
  );
}

function pauseStep(view: Act3WorldRuntimeView): string {
  if (view.interactionStage === 'awaiting_arbitration') return '判断谁会回应';
  if (view.interactionStage === 'awaiting_reactions') return '人物回应';
  return '现场继续发展';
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
  const interrupted = !busy && !view.paused && view.interactionStage !== null;
  if (!view.paused && message === null && !view.completed && !interrupted) return null;
  const failedBeat = view.pauseReason === 'ai_failure';
  const title = view.completed
    ? `${view.act.label}已经结束`
    : interrupted
      ? '现场节拍等待继续'
      : failedBeat
        ? `${pauseStep(view)}没有完成`
        : view.pauseReason === 'player'
          ? '游戏已暂停'
          : '现场停在最后一个有效位置';
  const detail = view.completed
    ? '本幕现场已经收束，接下来进入必经幕记。'
    : interrupted
      ? '不会自动追赶；继续后将从未完成阶段接续。'
      : (message ??
        (view.pauseReason === 'player'
          ? '现场和后台推进均已冻结。'
          : '刚才生成的内容没有写入剧情。'));
  return (
    <aside
      className={`status-message ${view.completed ? 'status-message--success' : 'status-message--error'}`}
      role="status"
    >
      <strong className="status-message__title">{title}</strong>
      <p className="status-message__detail">{detail}</p>
      {(failedBeat || interrupted) && (
        <p className="status-message__retained">
          这不是剧情结束；你的原话和此前已发生的回应都已保留，未通过的内容没有写入剧情。
        </p>
      )}
      {(view.pauseReason === 'ai_failure' || interrupted) && (
        <button className="primary-button" type="button" disabled={busy} onClick={onRetry}>
          {interrupted ? '继续未完成节拍' : '重新尝试这一步'}
        </button>
      )}
    </aside>
  );
}

type InputDockProps = Pick<
  WorldScenePageProps,
  'view' | 'busy' | 'draft' | 'onDraftChange' | 'onSubmit' | 'onContinue'
>;

function ActionGuidance({ view }: { readonly view: Act3WorldRuntimeView }) {
  return (
    <section className="intent-guidance" aria-label="当前行动边界">
      <p>
        <span>眼下要紧</span>
        <strong>{view.action.objective}</strong>
      </p>
      <p>
        <span>职责边界</span>
        <strong>{view.action.dutyBoundary}</strong>
      </p>
    </section>
  );
}

function SceneActionControl({
  view,
  busy,
  continueSummary,
  onContinue,
}: Pick<InputDockProps, 'view' | 'busy' | 'onContinue'> & {
  readonly continueSummary: string;
}) {
  const canContinue =
    !busy && !view.paused && !view.completed && (view.action.canSettle || view.action.canContinue);
  let label = view.action.canSettle ? '进入本幕结算' : '继续现场';
  if (busy) label = view.action.canSettle ? '正在结算…' : '现场正在发展…';
  return (
    <div className="scene-action-control">
      <p>{continueSummary}</p>
      <button className="primary-button" type="button" disabled={!canContinue} onClick={onContinue}>
        {label}
      </button>
    </div>
  );
}

function InputDock(props: InputDockProps) {
  const canAct = !props.busy && !props.view.paused && !props.view.completed;
  const canIntervene =
    canAct && props.view.action.phase !== 'awaiting_ai' && !props.view.action.canSettle;
  const canSubmit = canIntervene && props.draft.trim().length > 0;
  const submit = () => {
    if (canSubmit) props.onSubmit();
  };
  const interaction = props.view.scenePresentation.interaction;
  const continueSummary = props.view.action.canSettle
    ? '现场已经自然收束，已发生的事实将进入本幕幕记。'
    : interaction.continueSummary;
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
        <ActionGuidance view={props.view} />
        <textarea
          id="worldActionInput"
          value={props.draft}
          maxLength={interaction.maxLength}
          disabled={!canIntervene}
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
      {props.view.action.latestFeedback !== null && (
        <p className="intent-feedback" role="status">
          <span>刚才的反馈</span>
          <strong>{props.view.action.latestFeedback}</strong>
        </p>
      )}
      <SceneActionControl
        view={props.view}
        busy={props.busy}
        continueSummary={continueSummary}
        onContinue={props.onContinue}
      />
    </form>
  );
}

const SINGLE_PAGE_QUERY = '(max-width: 900px), (orientation: portrait)';

function useSinglePageMode(): boolean {
  const [singlePage, setSinglePage] = useState(() => window.matchMedia(SINGLE_PAGE_QUERY).matches);
  useEffect(() => {
    const query = window.matchMedia(SINGLE_PAGE_QUERY);
    const update = () => setSinglePage(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return singlePage;
}

function useReadingPosition(spreadCount: number, singlePage: boolean) {
  const [requestedSpreadIndex, setRequestedSpreadIndex] = useState(Number.MAX_SAFE_INTEGER);
  const [side, setSide] = useState<WorldReadingSide>('left');
  const lastSpreadIndex = Math.max(0, spreadCount - 1);
  const spreadIndex = Math.min(requestedSpreadIndex, lastSpreadIndex);
  const canPrevious = singlePage ? side === 'right' || spreadIndex > 0 : spreadIndex > 0;
  const canNext = singlePage
    ? side === 'left' || spreadIndex < lastSpreadIndex
    : spreadIndex < lastSpreadIndex;
  const chooseSpread = (nextIndex: number) => {
    setRequestedSpreadIndex(nextIndex === lastSpreadIndex ? Number.MAX_SAFE_INTEGER : nextIndex);
  };
  const move = (direction: 'previous' | 'next') => {
    const next = moveWorldReadingPosition(
      { spreadIndex, side },
      direction,
      spreadCount,
      singlePage,
    );
    chooseSpread(next.spreadIndex);
    setSide(next.side);
  };
  const returnToLatest = () => {
    setRequestedSpreadIndex(Number.MAX_SAFE_INTEGER);
    setSide('left');
  };
  return {
    spreadIndex,
    side,
    canPrevious,
    canNext,
    onPrevious: () => move('previous'),
    onNext: () => move('next'),
    returnToLatest,
  };
}

interface PageTurnerProps extends Pick<Act3WorldScenePresentation, 'folio'> {
  readonly singlePage: boolean;
  readonly spreadIndex: number;
  readonly side: WorldReadingSide;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

function PageTurner({
  folio,
  singlePage,
  spreadIndex,
  side,
  canPrevious,
  canNext,
  onPrevious,
  onNext,
}: PageTurnerProps) {
  const leftFolio = folio.left + spreadIndex * 2;
  const rightFolio = folio.right + spreadIndex * 2;
  return (
    <nav className="page-turner" aria-label="当前场景分页">
      <button
        className="page-turn page-turn--previous"
        type="button"
        disabled={!canPrevious}
        onClick={onPrevious}
      >
        <span aria-hidden="true">←</span> 上一页
      </button>
      {singlePage ? (
        <span
          className="page-folio page-folio--single"
          aria-label={`第 ${side === 'left' ? leftFolio : rightFolio} 页`}
        >
          {side === 'left' ? leftFolio : rightFolio}
        </span>
      ) : (
        <>
          <span className="page-folio page-folio--left" aria-label={`左页，第 ${leftFolio} 页`}>
            {leftFolio}
          </span>
          <span className="page-folio page-folio--right" aria-label={`右页，第 ${rightFolio} 页`}>
            {rightFolio}
          </span>
        </>
      )}
      <button
        className="page-turn page-turn--next"
        type="button"
        disabled={!canNext}
        onClick={onNext}
      >
        下一页 <span aria-hidden="true">→</span>
      </button>
    </nav>
  );
}

function SceneToolbar({
  view,
  presentation,
  title,
  onPause,
  onResume,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly presentation: Act3WorldScenePresentation;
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
        <span className="scene-chapter-label">{presentation.chapterLabel}</span>
        <h1 ref={title} className="scene-title" id="worldSceneTitle" tabIndex={-1}>
          {presentation.title}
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
  readonly busy: boolean;
  readonly busyLabel: string;
  readonly concealedBeats: { readonly eventId: string; readonly fromIndex: number } | null;
  readonly message: string | null;
  readonly draft: string;
  readonly onDraftChange: (value: string) => void;
  readonly onSubmit: () => void;
  readonly onContinue: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onRetry: () => void;
}

// This component owns one complete book spread so reading position and action position stay atomic.
// eslint-disable-next-line max-lines-per-function
function WorldSceneBook(props: WorldScenePageProps) {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), [props.view.sceneId]);
  const singlePage = useSinglePageMode();
  const readingEntries = splitWorldReadingEntries(props.view.events, props.concealedBeats);
  const spreads = paginateWorldEvents(readingEntries);
  const reading = useReadingPosition(spreads.length, singlePage);
  const currentSpread = spreads[reading.spreadIndex] ?? { left: [], right: [] };
  const latestSpread = reading.spreadIndex === spreads.length - 1;
  const readingPresentation = presentationForReadingPosition(
    currentSpread,
    reading.side,
    props.view.scenePresentation,
    singlePage,
  );
  const runAtLatest = (action: () => void) => {
    reading.returnToLatest();
    action();
  };
  return (
    <BookFrame
      label={`当前位置：${readingPresentation.title}`}
      className={`scene-spread scene-spread--reading-${reading.side}`}
    >
      <SceneToolbar
        view={props.view}
        presentation={readingPresentation}
        title={title}
        onPause={props.onPause}
        onResume={props.onResume}
      />
      <div className="scene-workbench">
        <section className="left-page left-page--workbench">
          <SceneSidebar presentation={readingPresentation} view={props.view} />
          <div className="page-story-viewport page-story-viewport--left">
            <div className="page-story page-story--left story-scroll" aria-live="polite">
              <EventList
                events={currentSpread.left}
                label="左页现场记录"
                revealingEventId={props.busy ? (props.view.events.at(-1)?.eventId ?? null) : null}
              />
              {props.busy &&
                latestSpread &&
                (!singlePage ? currentSpread.right.length === 0 : reading.side === 'left') && (
                  <ProgressLine label={props.busyLabel} />
                )}
            </div>
          </div>
        </section>
        <section className="right-page right-page--workbench">
          <div className="page-story-viewport page-story-viewport--right">
            <div className="page-story page-story--right story-scroll" aria-live="polite">
              <EventList
                events={currentSpread.right}
                label="右页续写的现场记录"
                revealingEventId={props.busy ? (props.view.events.at(-1)?.eventId ?? null) : null}
              />
              {props.busy &&
                latestSpread &&
                (!singlePage ? currentSpread.right.length > 0 : reading.side === 'right') && (
                  <ProgressLine label={props.busyLabel} />
                )}
            </div>
          </div>
          <div className="action-dock">
            <SceneStatus
              view={props.view}
              busy={props.busy}
              message={props.message}
              onRetry={props.onRetry}
            />
            <InputDock
              view={props.view}
              busy={props.busy}
              draft={props.draft}
              onDraftChange={props.onDraftChange}
              onSubmit={() => runAtLatest(props.onSubmit)}
              onContinue={() => runAtLatest(props.onContinue)}
            />
          </div>
        </section>
      </div>
      <PageTurner
        folio={readingPresentation.folio}
        singlePage={singlePage}
        spreadIndex={reading.spreadIndex}
        side={reading.side}
        canPrevious={reading.canPrevious}
        canNext={reading.canNext}
        onPrevious={reading.onPrevious}
        onNext={reading.onNext}
      />
    </BookFrame>
  );
}

export function WorldScenePage(props: WorldScenePageProps) {
  return <WorldSceneBook key={props.view.sceneId} {...props} />;
}
