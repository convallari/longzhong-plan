import { useCallback, useEffect, useRef, useState } from 'react';
import type { Act3WorldRuntimeView, CampaignBookPageView } from '@longzhong/game-runtime';

import { BookFrame } from './components/book-frame';
import { Overlay } from './components/overlay';
import { TabRail, type BookTab } from './components/tab-rail';
import { WorldChapterDirectory } from './components/world-chapter-directory';
import { WorldDevelopmentInspector } from './components/world-development-inspector';
import { WorldScenePage } from './components/world-scene-page';
import { CampaignRecapPage } from './components/campaign-recap-page';
import { CampaignMediaPage } from './components/campaign-media-page';
import { useAct3WorldSession } from './use-campaign-world-session';
import type { Act3WorldDeleteTarget } from './act3-world-session-types';

type Session = ReturnType<typeof useAct3WorldSession>;

function useCampaignBookPosition(view: Act3WorldRuntimeView | null) {
  const pages = view?.bookPages ?? [];
  const latestPageId = pages.at(-1)?.pageId ?? null;
  const [selectedPageId, setSelectedPageId] = useState<string | null>(latestPageId);
  const previousLatestPageId = useRef(latestPageId);
  const previousPageIds = useRef(new Set(pages.map((page) => page.pageId)));
  useEffect(() => {
    const addedMedia = pages.find(
      (page) => page.kind === 'media' && !previousPageIds.current.has(page.pageId),
    );
    if (previousPageIds.current.size > 0 && addedMedia !== undefined) {
      setSelectedPageId(addedMedia.pageId);
    } else if (latestPageId !== previousLatestPageId.current) {
      setSelectedPageId(latestPageId);
    }
    previousLatestPageId.current = latestPageId;
    previousPageIds.current = new Set(pages.map((page) => page.pageId));
  }, [latestPageId, pages]);
  const foundIndex = pages.findIndex((page) => page.pageId === selectedPageId);
  const selectedIndex = foundIndex < 0 ? Math.max(0, pages.length - 1) : foundIndex;
  const page = pages[selectedIndex] ?? pages.at(-1) ?? null;
  const move = (offset: -1 | 1) => {
    const nextIndex = Math.min(pages.length - 1, Math.max(0, selectedIndex + offset));
    setSelectedPageId(pages[nextIndex]?.pageId ?? null);
  };
  return {
    page,
    canPrevious: selectedIndex > 0,
    canNext: selectedIndex >= 0 && selectedIndex < pages.length - 1,
    previous: () => move(-1),
    next: () => move(1),
  };
}

function LoadingBook() {
  return (
    <BookFrame label="正在打开世界记录" className="centered-spread">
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
  const debug = session.debugEnabled && session.view !== null ? ' game-book-shell--debug' : '';
  return `game-book-shell game-book-shell--${session.phase}${debug}`;
}

function BlockedBook({
  message,
  onRetry,
}: {
  readonly message: string;
  readonly onRetry: () => void;
}) {
  return (
    <BookFrame label="暂时不能进入" className="centered-spread">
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

function TaskDrawer({ view }: { readonly view: Act3WorldRuntimeView | null }) {
  if (view === null) return <p className="empty-state">进入现场后，这里会显示你已承担的职责。</p>;
  return (
    <div className="drawer-list">
      <article className="drawer-card drawer-card--current">
        <h3>
          {view.act.label} · {view.act.title}
        </h3>
        <p>{view.location.description}</p>
      </article>
      <section>
        <h3>四项记录</h3>
        <div className="drawer-metrics">
          {view.metrics.map((metric) => (
            <article className="drawer-card" key={metric.metricId}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </article>
          ))}
        </div>
        {view.recentMetricEvidence.slice(-4).map((evidence) => (
          <p className="metric-evidence" key={evidence.evidenceId}>
            {evidence.metricLabel} {evidence.delta > 0 ? '+' : ''}
            {evidence.delta}：{evidence.reason}
          </p>
        ))}
      </section>
      <section>
        <h3>当前职责</h3>
        {view.duties.map((duty) => (
          <article className="drawer-card" key={duty.dutyId}>
            <p>{duty.label}</p>
          </article>
        ))}
      </section>
      {view.completed && <p className="completion-note">本幕已结算，幕记已进入史页。</p>}
    </div>
  );
}

function PeopleDrawer({ view }: { readonly view: Act3WorldRuntimeView | null }) {
  if (view === null) return <p className="empty-state">人物见过你之后，可信证据会留在这里。</p>;
  return (
    <div className="drawer-list">
      {view.relationships.map((relationship) => (
        <article className="drawer-card" key={relationship.characterId}>
          <header>
            <div>
              <h3>{relationship.characterName}</h3>
              <p>{relationship.publicRole}</p>
            </div>
            <strong>{relationship.attitude}</strong>
          </header>
          <p>{relationship.present ? '正在现场' : '不在当前地点'}</p>
          <p>{relationship.baseRelationToPlayer}</p>
          <p>{relationship.manifestedRecognition}</p>
          {relationship.recentEvidence.length === 0 ? (
            <p className="empty-state">还没有新的可见关系依据。</p>
          ) : (
            <ul>
              {relationship.recentEvidence.map((evidence, index) => (
                <li key={`${relationship.characterId}.${index}`}>{evidence.summary}</li>
              ))}
            </ul>
          )}
          {relationship.visibleOpenMatters.length > 0 && (
            <ul>
              {relationship.visibleOpenMatters.map((matter) => (
                <li key={matter}>未决：{matter}</li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

function HistoryDrawer({ view }: { readonly view: Act3WorldRuntimeView | null }) {
  if (view === null || view.historyEntries.length === 0) {
    return <p className="empty-state">这里只记录已经发生的历史节点，不提前展示后来之事。</p>;
  }
  return (
    <div className="history-list">
      {view.actRecaps.map((recap, index) => (
        <article className="history-entry" key={recap.actId}>
          <h3>第{index + 1}幕幕记</h3>
          <p>{recap.text ?? `待成文：${recap.facts.map((fact) => fact.text).join('；')}`}</p>
        </article>
      ))}
      {view.historyEntries.map((entry) => (
        <article className="history-entry" key={entry.attractorId}>
          <h3>{entry.title}</h3>
          <p>已经发生，具体经过以连续现场记录为准。</p>
        </article>
      ))}
    </div>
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
      <h3>世界状态</h3>
      <p>暂停游戏会冻结剧情现场和后台世界推进；返回目录或关闭页面也不会在后台补算剧情。</p>
      {draft.length > 0 && (
        <p className="warning-note">未提交的草稿保留在输入框中，暂停不会清空它。</p>
      )}
      <h3>人物推演</h3>
      <p>
        {session.aiMode === 'live'
          ? '当前连接真实 AI。人物会提出对白和可观察行动；只有通过在场、知识、能力与历史边界校验后，事件才会进入记录。'
          : '当前没有连接真实 AI。六幕人物互动与幕记不会用模板内容代替，因此不能开始或载入记录。'}
      </p>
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
      <div className="modal-actions">
        <button className="text-button" type="button" onClick={onClose}>
          合上书签
        </button>
        {playing && (
          <>
            <button
              className="secondary-button"
              type="button"
              onClick={() => void (session.view?.paused ? session.resume() : session.pause())}
            >
              {session.view?.paused ? '继续游戏' : '暂停游戏'}
            </button>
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
    tab === 'tasks' ? '职责' : tab === 'people' ? '人物' : tab === 'history' ? '史页' : '系统';
  return (
    <Overlay title={title} onClose={onClose}>
      {tab === 'tasks' && <TaskDrawer view={session.view} />}
      {tab === 'people' && <PeopleDrawer view={session.view} />}
      {tab === 'history' && <HistoryDrawer view={session.view} />}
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
          tab === 'people' || tab === 'history' ? 'characterRecordOpen' : 'uiConfirm',
        );
      }
      setActiveTab((current) => (current === tab ? null : tab));
    },
    [activeTab, session],
  );
  return { activeTab, setActiveTab, openTab };
}

function CampaignReadingView({
  session,
  page,
  draft,
  setDraft,
  canPrevious,
  canNext,
  previous,
  next,
}: {
  readonly session: Session;
  readonly page: CampaignBookPageView;
  readonly draft: string;
  readonly setDraft: (value: string) => void;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly previous: () => void;
  readonly next: () => void;
}) {
  const view = session.view;
  if (view === null) return null;
  const turn = (action: () => void) => {
    session.playAudioCue('pageTurn');
    action();
  };
  const navigation = {
    canPrevious,
    canNext,
    onPrevious: () => turn(previous),
    onNext: () => turn(next),
  };
  if (page.kind === 'media') return <CampaignMediaPage page={page} {...navigation} />;
  if (page.kind === 'recap') {
    return (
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
  }
  return (
    <WorldScenePage
      view={view}
      page={page}
      busy={session.busy}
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
      onDraftChange={setDraft}
      onSubmit={() => {
        const submittedDraft = draft;
        void session.submit(submittedDraft, () => setDraft(''));
      }}
      onContinue={() => {
        if (view.action.canSettle) void session.settleAct();
        else if (view.action.canContinue) void session.continueScene();
      }}
      onPause={() => void session.pause()}
      onResume={() => void session.resume()}
      onRetry={() => void session.retryEvolution()}
      {...navigation}
    />
  );
}

export function App() {
  const session = useAct3WorldSession(window);
  const book = useCampaignBookPosition(session.view);
  const { activeTab, setActiveTab, openTab } = useBookTab(session);
  const [draft, setDraft] = useState('');
  const previousPhase = useRef(session.phase);
  const focusDirectory = previousPhase.current === 'playing' && session.phase === 'directory';
  useEffect(() => {
    previousPhase.current = session.phase;
    if (session.phase !== 'playing') setDraft('');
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
        canPrevious={book.canPrevious}
        canNext={book.canNext}
        previous={book.previous}
        next={book.next}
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
