import { useCallback, useEffect, useRef, useState } from 'react';
import type { Act3WorldRuntimeView, CampaignBookPageView } from '@longzhong/game-runtime';

import {
  actTransitionCutsceneFor,
  type ActTransitionCutsceneDefinition,
} from './act-transition-cutscene-data';
import { ActTransitionCutscene } from './components/act-transition-cutscene';
import { BookFrame } from './components/book-frame';
import { GoalDrawer, JournalDrawer, OriginalTextDrawer } from './components/book-drawers';
import { Overlay } from './components/overlay';
import { TabRail, type BookTab } from './components/tab-rail';
import { WorldChapterDirectory } from './components/world-chapter-directory';
import { WorldScenePage } from './components/world-scene-page';
import { CampaignRecapPage } from './components/campaign-recap-page';
import { CampaignMediaPage } from './components/campaign-media-page';
import { SystemDrawer } from './components/system-drawer';
import {
  SystemDrawerLifecycle,
  type SystemDrawerPauseState,
} from './components/system-drawer-lifecycle';
import { useSinglePageMode } from './components/world-reading-position';
import { useBookPageTurn } from './components/use-book-page-turn';
import {
  moveWorldReadingPosition,
  type WorldReadingSide,
} from './components/world-reading-flow-policy';
import { useAct3WorldSession } from './use-campaign-world-session';
import type { PlayerInputMode } from './player-input-mode';
import { worldBusyLabel } from './world-session-copy';

type Session = ReturnType<typeof useAct3WorldSession>;

function useCampaignBookPosition(view: Act3WorldRuntimeView | null, singlePage: boolean) {
  const pages = view?.bookPages ?? [];
  const latestPageId = pages.at(-1)?.pageId ?? null;
  const [selectedPageId, setSelectedPageId] = useState<string | null>(latestPageId);
  const [side, setSide] = useState<WorldReadingSide>('left');
  const previousLatestPageId = useRef(latestPageId);
  const previousPageIds = useRef(new Set(pages.map((page) => page.pageId)));
  useEffect(() => {
    const initialActIntro = pages.find(
      (page) =>
        page.kind === 'media' && page.role === 'act_intro' && page.actId === view?.act.actId,
    );
    const addedMedia = pages.find(
      (page) => page.kind === 'media' && !previousPageIds.current.has(page.pageId),
    );
    if (
      previousPageIds.current.size === 0 &&
      view?.revision === 0 &&
      initialActIntro !== undefined
    ) {
      setSelectedPageId(initialActIntro.pageId);
      setSide('left');
    } else if (previousPageIds.current.size > 0 && addedMedia !== undefined) {
      setSelectedPageId(addedMedia.pageId);
      setSide('left');
    } else if (latestPageId !== previousLatestPageId.current) {
      setSelectedPageId(latestPageId);
      setSide('left');
    }
    previousLatestPageId.current = latestPageId;
    previousPageIds.current = new Set(pages.map((page) => page.pageId));
  }, [latestPageId, pages, view?.act.actId, view?.revision]);
  const foundIndex = pages.findIndex((page) => page.pageId === selectedPageId);
  const selectedIndex = foundIndex < 0 ? Math.max(0, pages.length - 1) : foundIndex;
  const page = pages[selectedIndex] ?? pages.at(-1) ?? null;
  const sceneSingleLeaf = singlePage && page?.kind === 'scene';
  const move = (direction: 'previous' | 'next') => {
    if (sceneSingleLeaf) {
      const delta = direction === 'previous' ? -1 : 1;
      const nextIndex = Math.min(Math.max(0, selectedIndex + delta), pages.length - 1);
      setSelectedPageId(pages[nextIndex]?.pageId ?? null);
      setSide(direction === 'previous' ? 'right' : 'left');
      return;
    }
    const next = moveWorldReadingPosition(
      { spreadIndex: selectedIndex, side },
      direction,
      pages.length,
      singlePage,
    );
    setSelectedPageId(pages[next.spreadIndex]?.pageId ?? null);
    setSide(next.side);
  };
  return {
    page,
    side: sceneSingleLeaf ? 'right' : side,
    singlePage,
    canPrevious: sceneSingleLeaf
      ? selectedIndex > 0
      : singlePage
        ? side === 'right' || selectedIndex > 0
        : selectedIndex > 0,
    canNext: sceneSingleLeaf
      ? selectedIndex >= 0 && selectedIndex < pages.length - 1
      : singlePage
        ? side === 'left' || (selectedIndex >= 0 && selectedIndex < pages.length - 1)
        : selectedIndex >= 0 && selectedIndex < pages.length - 1,
    previous: () => move('previous'),
    next: () => move('next'),
  };
}

function LoadingBook() {
  return (
    <BookFrame label="正在打开世界记录" className="centered-spread centered-spread--loading">
      <h1>正在恢复现场</h1>
      <p className="lead-copy">正在翻到上次停下的地方。</p>
    </BookFrame>
  );
}

function bookShellClassName(session: Session): string {
  return `game-book-shell game-book-shell--${session.phase}`;
}

function BlockedBook({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => Promise<void>;
}) {
  const [checking, setChecking] = useState(false);
  const [retryNotice, setRetryNotice] = useState<string | null>(null);
  const retry = async () => {
    if (checking) return;
    setChecking(true);
    setRetryNotice(null);
    try {
      await onRetry();
      setRetryNotice('再次核对完成；现场仍保持冻结。请按上方提示处理后再试。');
    } finally {
      setChecking(false);
    }
  };
  return (
    <BookFrame label="暂时不能进入" className="centered-spread centered-spread--blocked">
      <h1>现场已安全冻结</h1>
      <p className="lead-copy">{message}</p>
      <button
        className="primary-button"
        type="button"
        disabled={checking}
        onClick={() => void retry()}
      >
        {checking ? '正在核对…' : '重新检查'}
      </button>
      {retryNotice !== null && (
        <p className="retry-notice" role="status" aria-live="polite">
          {retryNotice}
        </p>
      )}
    </BookFrame>
  );
}

function DirectoryView({
  session,
  focusOnMount,
}: {
  readonly session: Session;
  readonly focusOnMount: boolean;
}) {
  return (
    <WorldChapterDirectory
      busy={session.busy}
      message={session.message}
      focusOnMount={focusOnMount}
      liveAiAvailable={session.aiMode === 'live'}
      onStart={() => void session.startNew()}
    />
  );
}

function BookDrawer({
  tab,
  session,
  draft,
  systemPauseState,
  onClose,
  onSystemWorldChanged,
  onRetrySystemPause,
}: {
  readonly tab: BookTab | null;
  readonly session: Session;
  readonly draft: string;
  readonly systemPauseState: SystemDrawerPauseState;
  readonly onClose: () => void;
  readonly onSystemWorldChanged: () => void;
  readonly onRetrySystemPause: () => void;
}) {
  if (tab === null) return null;
  const title =
    tab === 'original' ? '原文' : tab === 'goals' ? '目标' : tab === 'journal' ? '志册' : '系统';
  return (
    <Overlay title={title} onClose={onClose}>
      {tab === 'original' && (
        <OriginalTextDrawer view={session.view} onAudioCue={session.playAudioCue} />
      )}
      {tab === 'goals' && <GoalDrawer view={session.view} />}
      {tab === 'journal' && (
        <JournalDrawer
          view={session.view}
          onReturnToBook={onClose}
          onAudioCue={session.playAudioCue}
        />
      )}
      {tab === 'system' && (
        <SystemDrawer
          session={session}
          draft={draft}
          pauseState={systemPauseState}
          onClose={onClose}
          onWorldChanged={onSystemWorldChanged}
          onRetryPause={onRetrySystemPause}
        />
      )}
    </Overlay>
  );
}

function useBookTab(session: Session) {
  const [activeTab, setActiveTab] = useState<BookTab | null>(null);
  const [systemPauseState, setSystemPauseState] =
    useState<SystemDrawerPauseState>('not-applicable');
  const systemLifecycle = useRef(new SystemDrawerLifecycle()).current;

  const closeTab = useCallback(() => {
    if (activeTab !== null) session.playAudioCue('uiSecondary');
    if (activeTab === 'system') {
      setSystemPauseState('not-applicable');
      void systemLifecycle.close(session);
    }
    setActiveTab(null);
  }, [activeTab, session, systemLifecycle]);

  const closeSystemWithoutResume = useCallback(() => {
    setActiveTab(null);
    setSystemPauseState('not-applicable');
    void systemLifecycle.close(session, false);
  }, [session, systemLifecycle]);

  const openSystem = useCallback(() => {
    setActiveTab('system');
    void systemLifecycle.open(session, setSystemPauseState);
  }, [session, systemLifecycle]);

  const retrySystemPause = useCallback(() => {
    session.playAudioCue('uiActionStart');
    void systemLifecycle.open(session, setSystemPauseState);
  }, [session, systemLifecycle]);

  const openTab = useCallback(
    (tab: BookTab) => {
      if (activeTab === tab) {
        closeTab();
        return;
      }
      session.playAudioCue(
        tab === 'original' || tab === 'journal' ? 'characterRecordOpen' : 'uiConfirm',
      );
      if (tab === 'system') {
        openSystem();
        return;
      }
      if (activeTab === 'system') void systemLifecycle.close(session);
      setSystemPauseState('not-applicable');
      setActiveTab(tab);
    },
    [activeTab, closeTab, openSystem, session, systemLifecycle],
  );
  return {
    activeTab,
    systemPauseState,
    openTab,
    closeTab,
    closeSystemWithoutResume,
    retrySystemPause,
  };
}

interface CampaignReadingViewProps {
  readonly session: Session;
  readonly page: CampaignBookPageView;
  readonly draft: string;
  readonly setDraft: (value: string) => void;
  readonly inputMode: PlayerInputMode;
  readonly setInputMode: (value: PlayerInputMode) => void;
  readonly side: WorldReadingSide;
  readonly singlePage: boolean;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly previous: () => void;
  readonly next: () => void;
  readonly onOpenGoals: () => void;
  readonly onBeginNextAct: (completedActOrdinal: number) => void;
}

function selectInputMode(
  session: Pick<Session, 'playAudioCue'>,
  setInputMode: (mode: PlayerInputMode) => void,
  mode: PlayerInputMode,
): void {
  session.playAudioCue('uiConfirm');
  setInputMode(mode);
}

function CampaignReadingView(props: CampaignReadingViewProps) {
  const { session, page, previous, next } = props;
  const view = session.view;
  const pageTurn = useBookPageTurn((cue) =>
    session.playAudioCue(cue === 'confirm' ? 'uiConfirm' : 'pageTurn'),
  );
  if (view === null) return null;
  const navigation = {
    side: props.side,
    singlePage: props.singlePage,
    canPrevious: props.canPrevious,
    canNext: props.canNext,
    turning: pageTurn.turning,
    onPrevious: () => pageTurn.previous(previous),
    onNext: () => pageTurn.next(next),
  };
  let content;
  if (page.kind === 'media') {
    content = (
      <CampaignMediaPage page={page} {...navigation} onAdvance={() => pageTurn.advance(next)} />
    );
  } else if (page.kind === 'recap') {
    content = (
      <CampaignRecapPage
        view={view}
        page={page}
        busy={session.busy}
        message={session.message}
        onRetryRecap={() => void session.retryRecap(page.actId)}
        onNextAct={() => props.onBeginNextAct(page.actOrdinal)}
        onGenerateBiography={() => void session.generateBiography()}
        {...navigation}
      />
    );
  } else {
    content = (
      <WorldScenePage
        view={view}
        page={page}
        busy={session.busy}
        allowInputWhileBusy={session.busyStage === 'autonomous'}
        concealedBeats={session.concealedBeats}
        busyLabel={worldBusyLabel(session.busyStage)}
        message={session.message}
        draft={props.draft}
        inputMode={props.inputMode}
        onDraftChange={props.setDraft}
        onInputModeChange={(mode) => selectInputMode(session, props.setInputMode, mode)}
        onSubmit={() => {
          const submittedDraft = props.draft;
          void session.submit(submittedDraft, props.inputMode, () => props.setDraft(''));
        }}
        onPause={() => void session.pause()}
        onResume={() => void session.resume()}
        onRetry={() => void session.retryEvolution()}
        onOpenGoals={props.onOpenGoals}
        miniGameEnabled={session.miniGameEnabled}
        onPlayMiniGame={(container) => void session.playMiniGame(container)}
        {...navigation}
      />
    );
  }
  return (
    <div className="campaign-reading-transition" data-page-turn={pageTurn.direction ?? undefined}>
      {content}
    </div>
  );
}

function useActTransition(
  session: Pick<Session, 'enterNextAct' | 'phase' | 'playAudioCue' | 'view'>,
) {
  const [activeActTransition, setActiveActTransition] =
    useState<ActTransitionCutsceneDefinition | null>(null);
  const actOrdinal = session.view?.act.ordinal ?? null;
  const beginActTransition = (completedActOrdinal: number) => {
    const cutscene = actTransitionCutsceneFor(completedActOrdinal);
    if (cutscene === null) {
      void session.enterNextAct();
      return;
    }
    session.playAudioCue(cutscene.audioCue);
    setActiveActTransition(cutscene);
  };
  const completeActTransition = async () => {
    const entered = await session.enterNextAct();
    if (!entered) setActiveActTransition(null);
  };
  useEffect(() => {
    if (
      session.phase !== 'playing' ||
      (activeActTransition !== null && actOrdinal === activeActTransition.nextActOrdinal)
    )
      setActiveActTransition(null);
  }, [activeActTransition, actOrdinal, session.phase]);
  return { activeActTransition, beginActTransition, completeActTransition };
}

function usePlayerDraft(phase: Session['phase']) {
  const [draft, setDraft] = useState('');
  const [inputMode, setInputMode] = useState<PlayerInputMode>('speech');
  const previousPhase = useRef(phase);
  const focusDirectory = previousPhase.current === 'playing' && phase === 'directory';
  useEffect(() => {
    previousPhase.current = phase;
    if (phase !== 'playing') {
      setDraft('');
      setInputMode('speech');
    }
  }, [phase]);
  return { draft, setDraft, inputMode, setInputMode, focusDirectory };
}

export function App() {
  const session = useAct3WorldSession(window);
  const singlePage = useSinglePageMode();
  const book = useCampaignBookPosition(session.view, singlePage);
  const bookTab = useBookTab(session);
  const { draft, setDraft, inputMode, setInputMode, focusDirectory } = usePlayerDraft(
    session.phase,
  );
  const { activeActTransition, beginActTransition, completeActTransition } =
    useActTransition(session);
  let page;
  if (activeActTransition !== null && session.view !== null) {
    page = (
      <ActTransitionCutscene
        cutscene={activeActTransition}
        completedActLabel={session.view.act.label}
        onComplete={completeActTransition}
      />
    );
  } else if (session.phase === 'booting') page = <LoadingBook />;
  else if (session.phase === 'blocked') {
    page = (
      <BlockedBook
        message={session.message ?? '当前无法安全打开。'}
        onRetry={() => session.boot()}
      />
    );
  } else if (session.phase === 'directory' || session.view === null) {
    page = <DirectoryView session={session} focusOnMount={focusDirectory} />;
  } else if (book.page !== null) {
    page = (
      <CampaignReadingView
        session={session}
        page={book.page}
        draft={draft}
        setDraft={setDraft}
        inputMode={inputMode}
        setInputMode={setInputMode}
        side={book.side}
        singlePage={book.singlePage}
        canPrevious={book.canPrevious}
        canNext={book.canNext}
        previous={book.previous}
        next={book.next}
        onOpenGoals={() => bookTab.openTab('goals')}
        onBeginNextAct={beginActTransition}
      />
    );
  } else page = <LoadingBook />;
  return (
    <div
      className={bookShellClassName(session)}
      onPointerDownCapture={session.unlockAudio}
      onKeyDownCapture={session.unlockAudio}
    >
      {page}
      {activeActTransition === null && (
        <>
          <TabRail activeTab={bookTab.activeTab} onOpenTab={bookTab.openTab} />
          <BookDrawer
            tab={bookTab.activeTab}
            session={session}
            draft={draft}
            systemPauseState={bookTab.systemPauseState}
            onClose={bookTab.closeTab}
            onSystemWorldChanged={bookTab.closeSystemWithoutResume}
            onRetrySystemPause={bookTab.retrySystemPause}
          />
        </>
      )}
    </div>
  );
}
