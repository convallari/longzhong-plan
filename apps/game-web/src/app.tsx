import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import { BookFrame } from './components/book-frame';
import { ChapterDirectory } from './components/chapter-directory';
import { Overlay } from './components/overlay';
import { ScenePage } from './components/scene-page';
import { TabRail, type BookTab } from './components/tab-rail';
import { useGameWebSession } from './use-game-web-session';

type Session = ReturnType<typeof useGameWebSession>;

function LoadingBook() {
  return (
    <BookFrame label="正在打开书册" className="centered-spread">
      <p className="eyebrow">正在打开</p>
      <h1>史页之外</h1>
      <p className="lead-copy">正在寻找你的亲历。</p>
    </BookFrame>
  );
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
      <p className="eyebrow">暂时不能进入</p>
      <h1>书页没有被覆盖</h1>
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
  const [deleteSlotId, setDeleteSlotId] = useState<SaveSlotId | null>(null);
  const [focusSaveListVersion, setFocusSaveListVersion] = useState(focusOnMount ? 1 : 0);
  const closeDelete = useCallback(() => setDeleteSlotId(null), []);
  const confirmDelete = useCallback(async () => {
    if (deleteSlotId === null) return;
    if (await session.deleteSlot(deleteSlotId)) {
      setDeleteSlotId(null);
      setFocusSaveListVersion((version) => version + 1);
    }
  }, [deleteSlotId, session]);
  return (
    <>
      <ChapterDirectory
        slots={session.slots}
        busy={session.busy}
        message={session.message}
        focusSaveListVersion={focusSaveListVersion}
        onStart={session.startNew}
        onLoad={session.load}
        onDelete={setDeleteSlotId}
      />
      {deleteSlotId !== null && (
        <Overlay title="删除这段亲历" kind="modal" onClose={closeDelete}>
          <p>删除后无法恢复，其他记录不会受到影响。</p>
          <div className="modal-actions">
            <button className="text-button" type="button" onClick={closeDelete}>
              取消
            </button>
            <button
              className="danger-button"
              type="button"
              disabled={session.busy}
              onClick={confirmDelete}
            >
              确认删除
            </button>
          </div>
        </Overlay>
      )}
    </>
  );
}

function TaskDrawer({ view }: { readonly view: FirstSliceRuntimeView | null }) {
  if (view === null) return <p className="empty-state">进入剧情后，这里会显示此刻要处理的事。</p>;
  return (
    <div className="drawer-list">
      {view.page.objective !== null && (
        <article className="drawer-card drawer-card--current">
          <p className="eyebrow">此刻目标</p>
          <h3>{view.page.objective.label}</h3>
          <p>{view.page.objective.summary}</p>
        </article>
      )}
      <section>
        <h3>当前职责</h3>
        {view.activeDuties.map((duty) => (
          <article className="drawer-card" key={duty.label}>
            <h3>{duty.label}</h3>
            <p>{duty.summary}</p>
          </article>
        ))}
      </section>
      <section>
        <h3>未决事项</h3>
        {view.openMatters.length === 0 ? (
          <p className="empty-state">眼下没有悬而未决的承诺或说法。</p>
        ) : (
          view.openMatters.map((matter) => (
            <article className="drawer-card" key={matter.label}>
              <h3>{matter.label}</h3>
              <p>{matter.summary}</p>
            </article>
          ))
        )}
      </section>
      {view.recentFeedbackLines.length > 0 && (
        <section>
          <h3>最近完成</h3>
          <p>{view.recentFeedbackLines.map((line) => line.text).join(' ')}</p>
        </section>
      )}
    </div>
  );
}

function PeopleDrawer({ view }: { readonly view: FirstSliceRuntimeView | null }) {
  const character = view?.page.character;
  if (view === null)
    return <p className="empty-state">遇见人物后，这里会记录他们已经向你表现出的态度。</p>;
  if (character === null || character === undefined) {
    return <p className="empty-state">这一页没有正在与你交谈的人。</p>;
  }
  return (
    <article className="person-drawer">
      <p className="eyebrow">眼前人物</p>
      <h3>{character.displayName}</h3>
      <p>{character.surfaceIdentity}</p>
      <blockquote>{character.relationshipText}</blockquote>
      <h3>已经表现出的记忆</h3>
      <ul>
        {character.rememberedItems.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </article>
  );
}

function HistoryDrawer({ view }: { readonly view: FirstSliceRuntimeView | null }) {
  if (view === null || view.historyEntries.length === 0) {
    return <p className="empty-state">已经发生的原著节点会在这里出现，不会提前展示未来。</p>;
  }
  return (
    <div className="history-list">
      {view.historyEntries.map((entry) => (
        <article className="history-entry" key={entry.historyEntryId}>
          <h3>{entry.title}</h3>
          <p>
            <strong>后世所记</strong>
            {entry.recordedText}
          </p>
          <p>
            <strong>你的页边</strong>
            {entry.playerMarginText}
          </p>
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
  const playing = session.phase === 'playing';
  return (
    <div className="system-drawer">
      <h3>进度</h3>
      <p>每次真正发生的行动都会保存；只翻阅当前场景不会改变历史时间。</p>
      {draft.length > 0 && <p className="warning-note">这段未说出口的草稿只留在当前页面。</p>}
      <h3>AI 对话</h3>
      <p>
        {session.aiMode === 'live'
          ? '实时人物回应已连接。人物带着自己的结构化记忆回应，但不会替本地规则决定结果。'
          : session.aiMode === 'mock'
            ? '当前是本地审阅回应，用于离线检查流程，不代表真实模型理解能力。'
            : '当前使用完整固定路线；不可提交的自由输入已隐藏。'}
      </p>
      <div className="modal-actions">
        <button className="text-button" type="button" onClick={onClose}>
          合上书签
        </button>
        {playing && (
          <button
            className="primary-button"
            type="button"
            disabled={session.busy}
            onClick={() => void session.returnToDirectory()}
          >
            返回章节目录
          </button>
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
    tab === 'tasks' ? '任务' : tab === 'people' ? '人物' : tab === 'history' ? '史页' : '系统';
  return (
    <Overlay title={title} onClose={onClose}>
      {tab === 'tasks' && <TaskDrawer view={session.view} />}
      {tab === 'people' && <PeopleDrawer view={session.view} />}
      {tab === 'history' && <HistoryDrawer view={session.view} />}
      {tab === 'system' && <SystemDrawer session={session} draft={draft} onClose={onClose} />}
    </Overlay>
  );
}

function PlayingView({
  session,
  view,
  draft,
  setDraft,
  openSystem,
  openPeople,
}: {
  readonly session: Session;
  readonly view: FirstSliceRuntimeView;
  readonly draft: string;
  readonly setDraft: (value: string) => void;
  readonly openSystem: () => void;
  readonly openPeople: () => void;
}) {
  const [acknowledgedSequence, setAcknowledgedSequence] = useState<number | null>(null);
  const selectOption = useCallback(
    async (option: FirstSliceRuntimeOption) => {
      if (await session.selectOption(option)) setDraft('');
    },
    [session, setDraft],
  );
  const classifyDraft = useCallback(() => {
    if (draft.trim().length > 0) void session.classifyDraft(draft);
  }, [draft, session]);
  const confirmInteraction = useCallback(async () => {
    if (await session.confirmInteraction()) setDraft('');
  }, [session, setDraft]);
  const acknowledgeAi = useCallback(() => {
    setAcknowledgedSequence(view.sequence);
    session.acknowledgeAi();
  }, [session, view.sequence]);
  return (
    <ScenePage
      view={view}
      busy={session.busy}
      message={session.message}
      retryAvailable={session.retryAvailable}
      aiCapability={session.aiCapability}
      aiInteraction={session.aiInteraction}
      suppressRecentFeedback={
        acknowledgedSequence === view.sequence ||
        ['saving', 'expressing', 'complete'].includes(session.aiInteraction.kind)
      }
      draft={draft}
      onDraftChange={setDraft}
      onSelectOption={(option) => void selectOption(option)}
      onClassifyDraft={classifyDraft}
      onConfirmInteraction={() => void confirmInteraction()}
      onCancelAi={session.cancelAi}
      onAcknowledgeAi={acknowledgeAi}
      onPlayerIdle={() => void session.playerIdle()}
      onRetry={() => void session.retry()}
      onTurnPage={(direction) => void session.turnPage(direction)}
      onReturn={openSystem}
      onOpenCharacter={openPeople}
    />
  );
}

export function App() {
  const session = useGameWebSession(window);
  const [activeTab, setActiveTab] = useState<BookTab | null>(null);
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
  const openTab = useCallback(
    (tab: BookTab) => setActiveTab((current) => (current === tab ? null : tab)),
    [],
  );
  let page;
  if (session.phase === 'booting') page = <LoadingBook />;
  else if (session.phase === 'blocked')
    page = <BlockedBook message={session.message ?? '当前无法安全打开。'} onRetry={session.boot} />;
  else if (session.phase === 'directory' || session.view === null)
    page = <DirectoryView session={session} focusOnMount={focusDirectory} />;
  else
    page = (
      <PlayingView
        session={session}
        view={session.view}
        draft={draft}
        setDraft={setDraft}
        openSystem={() => setActiveTab('system')}
        openPeople={() => setActiveTab('people')}
      />
    );
  return (
    <div className={`game-book-shell game-book-shell--${session.phase}`}>
      {page}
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
