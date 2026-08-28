import { useCallback, useEffect, useRef, useState } from 'react';
import type { Act3WorldRuntimeView, CampaignBookPageView } from '@longzhong/game-runtime';

import { BookFrame } from './components/book-frame';
import { GoalDrawer, JournalDrawer, OriginalTextDrawer } from './components/book-drawers';
import { Overlay } from './components/overlay';
import { TabRail, type BookTab } from './components/tab-rail';
import { WorldChapterDirectory } from './components/world-chapter-directory';
import { WorldDevelopmentInspector } from './components/world-development-inspector';
import { WorldScenePage } from './components/world-scene-page';
import { CampaignRecapPage } from './components/campaign-recap-page';
import { CampaignMediaPage } from './components/campaign-media-page';
import { useSinglePageMode } from './components/world-reading-position';
import { useBookPageTurn } from './components/use-book-page-turn';
import {
  moveWorldReadingPosition,
  type WorldReadingSide,
} from './components/world-reading-flow-policy';
import { useAct3WorldSession } from './use-campaign-world-session';
import type { Act3WorldDeleteTarget } from './act3-world-session-types';
import type { PlayerInputMode } from './player-input-mode';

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
  const move = (direction: 'previous' | 'next') => {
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
    side,
    singlePage,
    canPrevious: singlePage ? side === 'right' || selectedIndex > 0 : selectedIndex > 0,
    canNext: singlePage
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
      <p className="lead-copy">正在核对最后一个有效的世界修订。</p>
    </BookFrame>
  );
}

function DevelopmentEvidence({ session }: { readonly session: Session }) {
  return session.debugEnabled && session.view !== null ? (
    <WorldDevelopmentInspector events={session.view.events} diagnostic={session.lastAiDiagnostic} />
  ) : null;
}

function bookShellClassName(session: Session): string {
  return `game-book-shell game-book-shell--${session.phase}`;
}

function BlockedBook({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <BookFrame label="暂时不能进入" className="centered-spread centered-spread--blocked">
      <h1>现场已安全冻结</h1>
      <p className="lead-copy">{message}</p>
      <button className="primary-button" type="button" onClick={onRetry}>
        重新检查
      </button>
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
  const [deleteTarget, setDeleteTarget] = useState<Act3WorldDeleteTarget | null>(null);
  const [focusSaveListVersion, setFocusSaveListVersion] = useState(focusOnMount ? 1 : 0);
  const closeDelete = useCallback(() => setDeleteTarget(null), []);
  const confirmDelete = useCallback(async () => {
    if (deleteTarget === null) return;
    if (await session.deleteSlot(deleteTarget)) {
      setDeleteTarget(null);
      setFocusSaveListVersion((version) => version + 1);
    }
  }, [deleteTarget, session]);
  return (
    <>
      <WorldChapterDirectory
        slots={session.slots}
        busy={session.busy}
        message={session.message}
        focusSaveListVersion={focusSaveListVersion}
        liveAiAvailable={session.aiMode === 'live'}
        onStart={() => void session.startNew()}
        onLoad={(slotId) => void session.load(slotId)}
        onDelete={setDeleteTarget}
      />
      {deleteTarget !== null && (
        <Overlay title="删除这段记录" kind="modal" onClose={closeDelete}>
          <p>删除后无法恢复，其他记录不会受到影响。</p>
          <div className="modal-actions">
            <button className="text-button" type="button" onClick={closeDelete}>
              取消
            </button>
            <button
              className="danger-button"
              type="button"
              disabled={session.busy}
              onClick={() => void confirmDelete()}
            >
              确认删除
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}

function SystemDrawer({
  session,
  draft,
  onClose,
}: {
  readonly session: Session;
  readonly draft: string;
  readonly onClose: () => void;
}) {
  const playing = session.phase === 'playing' && session.view !== null;
  return (
    <div className="system-drawer">
      <section className="system-ledger-section">
        <h3>世界状态</h3>
        <p>
          右上角“暂停游戏”会冻结剧情现场和后台世界推进；返回目录或关闭页面也不会在后台补算剧情。
        </p>
        {draft.length > 0 && (
          <p className="warning-note">未提交的草稿保留在输入框中，暂停不会清空它。</p>
        )}
      </section>
      <section className="system-ledger-section">
        <h3>人物推演</h3>
        <p>
          {session.aiMode === 'live'
            ? '当前连接真实 AI。人物会提出对白和可观察行动；只有通过在场、知识、能力与历史边界校验后，事件才会进入记录。'
            : '当前没有连接真实 AI。六幕人物互动与幕记不会用模板内容代替，因此不能开始或载入记录。'}
        </p>
      </section>
      <section className="system-ledger-section system-ledger-section--audio">
        <h3>效果音</h3>
        <p>音效只响应当下操作，不写入剧情存档，也不会在重载时重播历史。</p>
        <label className="audio-setting">
          <span>效果音量 {Math.round(session.audioSettings.effectsVolume * 100)}%</span>
          <input
            type="range"
            min="0"
            max="100"
            value={Math.round(session.audioSettings.effectsVolume * 100)}
            onChange={(event) => session.setEffectsVolume(Number(event.target.value) / 100)}
          />
        </label>
        <button
          className="secondary-button"
          type="button"
          onClick={() => session.setAudioMuted(!session.audioSettings.muted)}
        >
          {session.audioSettings.muted ? '恢复效果音' : '一键静音'}
        </button>
      </section>
      <div className="modal-actions">
        <button className="text-button" type="button" onClick={onClose}>
          合上书签
        </button>
        {playing && (
          <>
            <button
              className="primary-button"
              type="button"
              disabled={session.busy}
              onClick={() => void session.returnToDirectory()}
            >
              返回章节目录
            </button>
          </>
        )}
      </div>
    </div>
  );
}

function BookDrawer({
  tab,
  session,
  draft,
  onClose,
}: {
  readonly tab: BookTab | null;
  readonly session: Session;
  readonly draft: string;
  readonly onClose: () => void;
}) {
  if (tab === null) return null;
  const title =
    tab === 'original' ? '原文' : tab === 'goals' ? '目标' : tab === 'journal' ? '志册' : '系统';
  return (
    <Overlay title={title} onClose={onClose}>
      {tab === 'original' && <OriginalTextDrawer view={session.view} />}
      {tab === 'goals' && <GoalDrawer view={session.view} />}
      {tab === 'journal' && <JournalDrawer view={session.view} />}
      {tab === 'system' && <SystemDrawer session={session} draft={draft} onClose={onClose} />}
    </Overlay>
  );
}

function useBookTab(session: Session) {
  const [activeTab, setActiveTab] = useState<BookTab | null>(null);
  const openTab = useCallback(
    (tab: BookTab) => {
      if (activeTab !== tab) {
        session.playAudioCue(
          tab === 'original' || tab === 'journal' ? 'characterRecordOpen' : 'uiConfirm',
        );
      }
      setActiveTab((current) => (current === tab ? null : tab));
    },
    [activeTab, session],
  );
  return { activeTab, setActiveTab, openTab };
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
}

function CampaignReadingView({
  session,
  page,
  draft,
  setDraft,
  inputMode,
  setInputMode,
  side,
  singlePage,
  canPrevious,
  canNext,
  previous,
  next,
  onOpenGoals,
}: CampaignReadingViewProps) {
  const view = session.view;
  const pageTurn = useBookPageTurn(() => session.playAudioCue('pageTurn'));
  if (view === null) return null;
  const navigation = {
    side,
    singlePage,
    canPrevious,
    canNext,
    turning: pageTurn.turning,
    onPrevious: () => pageTurn.previous(previous),
    onNext: () => pageTurn.next(next),
  };
  let content;
  if (page.kind === 'media') content = <CampaignMediaPage page={page} {...navigation} />;
  else if (page.kind === 'recap') {
    content = (
      <CampaignRecapPage
        view={view}
        page={page}
        busy={session.busy}
        message={session.message}
        onRetryRecap={() => void session.retryRecap(page.actId)}
        onNextAct={() => void session.enterNextAct()}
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
        busyLabel={
          session.busyStage === 'arbitrating'
            ? '正在判断谁会回应…'
            : session.busyStage === 'reacting'
              ? '在场人物正在回应…'
              : '现场正在继续发展…'
        }
        message={session.message}
        draft={draft}
        inputMode={inputMode}
        onDraftChange={setDraft}
        onInputModeChange={setInputMode}
        onSubmit={() => {
          const submittedDraft = draft;
          void session.submit(submittedDraft, inputMode, () => setDraft(''));
        }}
        onPause={() => void session.pause()}
        onResume={() => void session.resume()}
        onRetry={() => void session.retryEvolution()}
        onOpenGoals={onOpenGoals}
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

export function App() {
  const session = useAct3WorldSession(window);
  const singlePage = useSinglePageMode();
  const book = useCampaignBookPosition(session.view, singlePage);
  const { activeTab, setActiveTab, openTab } = useBookTab(session);
  const [draft, setDraft] = useState('');
  const [inputMode, setInputMode] = useState<PlayerInputMode>('speech');
  const previousPhase = useRef(session.phase);
  const focusDirectory = previousPhase.current === 'playing' && session.phase === 'directory';
  useEffect(() => {
    previousPhase.current = session.phase;
    if (session.phase !== 'playing') {
      setDraft('');
      setInputMode('speech');
    }
  }, [session.phase]);
  useEffect(() => {
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing) return;
      event.preventDefault();
      setActiveTab((current) => (current === null ? 'system' : null));
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, []);
  let page;
  if (session.phase === 'booting') page = <LoadingBook />;
  else if (session.phase === 'blocked') {
    page = <BlockedBook message={session.message ?? '当前无法安全打开。'} onRetry={session.boot} />;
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
        onOpenGoals={() => openTab('goals')}
      />
    );
  } else page = <LoadingBook />;
  return (
    <div className={bookShellClassName(session)}>
      {page}
      <DevelopmentEvidence session={session} />
      <TabRail activeTab={activeTab} onOpenTab={openTab} />
      <BookDrawer
        tab={activeTab}
        session={session}
        draft={draft}
        onClose={() => setActiveTab(null)}
      />
    </div>
  );
}
