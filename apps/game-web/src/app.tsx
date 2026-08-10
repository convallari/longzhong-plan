import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type { Act3WorldRuntimeView } from '@longzhong/game-runtime';

import { BookFrame } from './components/book-frame';
import { Overlay } from './components/overlay';
import { TabRail, type BookTab } from './components/tab-rail';
import { WorldChapterDirectory } from './components/world-chapter-directory';
import { WorldScenePage } from './components/world-scene-page';
import { useAct3WorldSession } from './use-act3-world-session';

type Session = ReturnType<typeof useAct3WorldSession>;

const HISTORY_LABELS: Readonly<Record<string, string>> = {
  'attractor.act3.first-visit-absence': '一顾不遇',
  'attractor.act3.second-visit-absence': '二顾不遇',
  'attractor.act3.liu-bei-letter': '刘备亲笔留书，由诸葛均接收',
  'attractor.act3.decide-third-visit': '刘备决定择日第三顾',
};

const DUTY_LABELS: Readonly<Record<string, string>> = {
  'duty.act3.retinue-preparation': '随行准备与亲卫照应',
};

function LoadingBook() {
  return (
    <BookFrame label="正在打开世界记录" className="centered-spread">
      <p className="eyebrow">正在恢复现场</p>
      <h1>两顾空山</h1>
      <p className="lead-copy">正在核对最后一个有效的世界修订。</p>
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
      <p className="eyebrow">世界没有继续流逝</p>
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
      <WorldChapterDirectory
        slots={session.slots}
        busy={session.busy}
        message={session.message}
        focusSaveListVersion={focusSaveListVersion}
        liveAiAvailable={session.aiMode === 'live'}
        onStart={() => void session.startNew()}
        onLoad={(slotId) => void session.load(slotId)}
        onDelete={setDeleteSlotId}
      />
      {deleteSlotId !== null && (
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
  const nextLabel =
    view.nextAttractor === null ? null : HISTORY_LABELS[view.nextAttractor.attractorId];
  return (
    <div className="drawer-list">
      <article className="drawer-card drawer-card--current">
        <p className="eyebrow">此刻</p>
        <h3>{view.location.label}</h3>
        <p>{view.location.description}</p>
      </article>
      <section>
        <h3>当前职责</h3>
        {view.dutyIds.map((dutyId) => (
          <article className="drawer-card" key={dutyId}>
            <p>{DUTY_LABELS[dutyId] ?? '随行亲卫职责'}</p>
          </article>
        ))}
      </section>
      <section>
        <h3>尚未收束</h3>
        <p>{nextLabel ?? '第三幕已经收束，等待你决定何时离开。'}</p>
      </section>
    </div>
  );
}

function PeopleDrawer({ view }: { readonly view: Act3WorldRuntimeView | null }) {
  if (view === null) return <p className="empty-state">人物见过你之后，可信证据会留在这里。</p>;
  return (
    <div className="world-people-list">
      {view.relationships.map((relationship) => (
        <article className="world-person-card" key={relationship.characterId}>
          <header>
            <div>
              <p className="eyebrow">{relationship.present ? '正在眼前' : '不在当前地点'}</p>
              <h3>{relationship.characterName}</h3>
            </div>
            <strong>信任 {relationship.trust}/100</strong>
          </header>
          {relationship.recentEvidence.length === 0 ? (
            <p className="empty-state">还没有可说明信任变化的事件。</p>
          ) : (
            <ul>
              {relationship.recentEvidence.map((evidence, index) => (
                <li key={`${relationship.characterId}.${index}.${evidence.resultingTrust}`}>
                  {evidence.delta > 0 ? '+' : ''}
                  {evidence.delta}：{evidence.summary}（现为 {evidence.resultingTrust}）
                </li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

function HistoryDrawer({ view }: { readonly view: Act3WorldRuntimeView | null }) {
  if (view === null || view.satisfiedAttractorIds.length === 0) {
    return <p className="empty-state">这里只记录已经发生的历史节点，不提前展示后来之事。</p>;
  }
  return (
    <div className="history-list">
      {view.satisfiedAttractorIds.map((attractorId) => (
        <article className="history-entry" key={attractorId}>
          <p className="eyebrow">已经发生</p>
          <h3>{HISTORY_LABELS[attractorId] ?? '现场节点'}</h3>
          <p>它如何发生，以左页连续现场中的实际记录为准。</p>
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
          : '当前没有连接真实 AI。第三幕不会用模板剧情代替，因此不能开始或载入世界记录。'}
      </p>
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

export function App() {
  const session = useAct3WorldSession(window);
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
  const openTab = useCallback((tab: BookTab) => {
    setActiveTab((current) => (current === tab ? null : tab));
  }, []);
  let page;
  if (session.phase === 'booting') page = <LoadingBook />;
  else if (session.phase === 'blocked') {
    page = <BlockedBook message={session.message ?? '当前无法安全打开。'} onRetry={session.boot} />;
  } else if (session.phase === 'directory' || session.view === null) {
    page = <DirectoryView session={session} focusOnMount={focusDirectory} />;
  } else {
    page = (
      <WorldScenePage
        view={session.view}
        busy={session.busy}
        message={session.message}
        draft={draft}
        onDraftChange={setDraft}
        onSubmit={() => {
          const submittedDraft = draft;
          void session.submit(submittedDraft).then((accepted) => {
            if (accepted) setDraft('');
          });
        }}
        onContinue={() => void session.continueScene()}
        onPause={() => void session.pause()}
        onResume={() => void session.resume()}
        onRetry={() => void session.retryEvolution()}
        onOpenSystem={() => setActiveTab('system')}
      />
    );
  }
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
