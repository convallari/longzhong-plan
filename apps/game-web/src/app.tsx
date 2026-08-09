import { useCallback, useEffect, useRef, useState } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

import { ChapterDirectory } from './components/chapter-directory';
import { Overlay } from './components/overlay';
import { ScenePage } from './components/scene-page';
import { useGameWebSession } from './use-game-web-session';

type Session = ReturnType<typeof useGameWebSession>;
type PlayingOverlay = 'duties' | 'recap' | 'system' | null;

function LoadingBook() {
  return (
    <main className="book-stage">
      <section className="book-spread centered-spread" aria-live="polite">
        <p className="eyebrow">正在打开书册</p>
        <h1>检查本地存档与写入权限…</h1>
      </section>
    </main>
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
    <main className="book-stage">
      <section className="book-spread centered-spread">
        <p className="eyebrow">暂时不能进入</p>
        <h1>存档写入已安全停止</h1>
        <p className="lead-copy">{message}</p>
        <button className="primary-button" type="button" onClick={onRetry}>
          重新检查
        </button>
      </section>
    </main>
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
        <Overlay title="删除自动存档" kind="modal" onClose={closeDelete}>
          <p>这会删除所选进度，且无法恢复。其他存档不会受到影响。</p>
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

function usePlayingShortcuts(
  overlay: PlayingOverlay,
  openSystem: () => void,
  shouldConfirmUnload: boolean,
): void {
  useEffect(() => {
    if (overlay !== null) return;
    const keydown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        openSystem();
      }
    };
    window.addEventListener('keydown', keydown);
    return () => window.removeEventListener('keydown', keydown);
  }, [openSystem, overlay]);
  useEffect(() => {
    if (!shouldConfirmUnload) return;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', beforeUnload);
    return () => window.removeEventListener('beforeunload', beforeUnload);
  }, [shouldConfirmUnload]);
}

function usePlayingHistoryGuard(openSystem: () => void) {
  const allowBack = useRef(false);
  useEffect(() => {
    const marker = { longzhongGameWeb: 'playing' };
    window.history.pushState(marker, document.title);
    const popstate = () => {
      if (allowBack.current) return;
      window.history.pushState(marker, document.title);
      openSystem();
    };
    window.addEventListener('popstate', popstate);
    return () => window.removeEventListener('popstate', popstate);
  }, [openSystem]);
  return useCallback(async (returnToDirectory: () => Promise<boolean>) => {
    if (!(await returnToDirectory())) return;
    allowBack.current = true;
    window.history.back();
  }, []);
}

function DutiesOverlay({
  view,
  onClose,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onClose: () => void;
}) {
  return (
    <Overlay title="当前职责" onClose={onClose}>
      <p className="role-note">身份：{view.roleLabel ?? '随行之人'}</p>
      <div className="drawer-list">
        {view.activeDuties.map((duty) => (
          <article className="drawer-card" key={duty.label}>
            <h3>{duty.label}</h3>
            <p>{duty.summary}</p>
          </article>
        ))}
      </div>
    </Overlay>
  );
}

function RecapOverlay({
  view,
  onClose,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onClose: () => void;
}) {
  return (
    <Overlay title="玩家已知前情" onClose={onClose}>
      {view.recapLines.length === 0 ? (
        <p className="empty-state">尚未形成可回顾的前情记录。</p>
      ) : (
        <ol className="recap-list">
          {view.recapLines.map((line) => (
            <li key={line.lineId}>{line.text}</li>
          ))}
        </ol>
      )}
    </Overlay>
  );
}

function SystemOverlay({
  busy,
  draft,
  onClose,
  onReturnToDirectory,
}: {
  readonly busy: boolean;
  readonly draft: string;
  readonly onClose: () => void;
  readonly onReturnToDirectory: () => void;
}) {
  return (
    <Overlay title="存档与退出" kind="modal" onClose={onClose}>
      <p>当前进度已在每次有效行动后自动保存。返回目录不会回滚剧情。</p>
      {draft.length > 0 && <p className="warning-note">未提交的自由表达草稿不会保留。</p>}
      <div className="modal-actions">
        <button className="text-button" type="button" onClick={onClose}>
          继续游戏
        </button>
        <button
          className="primary-button"
          type="button"
          disabled={busy}
          onClick={onReturnToDirectory}
        >
          安全返回目录
        </button>
      </div>
    </Overlay>
  );
}

function PlayingOverlays({
  overlay,
  view,
  session,
  draft,
  onClose,
  onReturnToDirectory,
}: {
  readonly overlay: PlayingOverlay;
  readonly view: FirstSliceRuntimeView;
  readonly session: Session;
  readonly draft: string;
  readonly onClose: () => void;
  readonly onReturnToDirectory: () => void;
}) {
  if (overlay === 'duties') return <DutiesOverlay view={view} onClose={onClose} />;
  if (overlay === 'recap') return <RecapOverlay view={view} onClose={onClose} />;
  if (overlay === 'system')
    return (
      <SystemOverlay
        busy={session.busy}
        draft={draft}
        onClose={onClose}
        onReturnToDirectory={onReturnToDirectory}
      />
    );
  return null;
}

function usePlayingRetry(session: Session, clearDraft: () => void): () => Promise<void> {
  return useCallback(async () => {
    if (await session.retry()) clearDraft();
  }, [clearDraft, session]);
}

function useDraftClassifier(session: Session, draft: string): () => void {
  return useCallback(() => {
    if (draft.trim().length > 0) void session.classifyDraft(draft);
  }, [draft, session]);
}

function PlayingView({
  session,
  view,
}: {
  readonly session: Session;
  readonly view: FirstSliceRuntimeView;
}) {
  const [overlay, setOverlay] = useState<PlayingOverlay>(null);
  const [draft, setDraft] = useState('');
  const [acknowledgedAiSequence, setAcknowledgedAiSequence] = useState<number | null>(null);
  const closeOverlay = useCallback(() => setOverlay(null), []);
  const openSystem = useCallback(() => setOverlay('system'), []);
  const leaveThroughHistory = usePlayingHistoryGuard(openSystem);
  usePlayingShortcuts(
    overlay,
    openSystem,
    session.busy || draft.length > 0 || session.aiInteraction.kind !== 'idle',
  );
  const selectOption = useCallback(
    async (option: FirstSliceRuntimeOption) => {
      if (option.kind === 'intent' && session.aiInteraction.kind === 'classifying') {
        session.cancelAi();
      }
      if ((await session.selectOption(option)) && option.kind !== 'intent') setDraft('');
    },
    [session],
  );
  const classifyDraft = useDraftClassifier(session, draft);
  const confirmIntent = useCallback(async () => {
    if (await session.confirmIntent()) setDraft('');
  }, [session]);
  const acknowledgeAi = useCallback(() => {
    setAcknowledgedAiSequence(view.sequence);
    session.acknowledgeAi();
  }, [session, view.sequence]);
  const clearDraft = useCallback(() => setDraft(''), []);
  const retry = usePlayingRetry(session, clearDraft);
  const returnToDirectory = useCallback(() => {
    void leaveThroughHistory(session.returnToDirectory);
  }, [leaveThroughHistory, session]);
  return (
    <>
      <ScenePage
        view={view}
        busy={session.busy}
        message={session.message}
        retryAvailable={session.retryAvailable}
        aiCapability={session.aiCapability}
        aiInteraction={session.aiInteraction}
        suppressRecentFeedback={
          acknowledgedAiSequence === view.sequence ||
          session.aiInteraction.kind === 'saving' ||
          session.aiInteraction.kind === 'expressing' ||
          session.aiInteraction.kind === 'complete'
        }
        draft={draft}
        onDraftChange={setDraft}
        onSelectOption={selectOption}
        onClassifyDraft={classifyDraft}
        onConfirmIntent={() => void confirmIntent()}
        onCancelAi={session.cancelAi}
        onAcknowledgeAi={acknowledgeAi}
        onRetry={retry}
        onOpenDuties={() => setOverlay('duties')}
        onOpenRecap={() => setOverlay('recap')}
        onOpenSystem={openSystem}
        onReturn={openSystem}
      />
      <PlayingOverlays
        overlay={overlay}
        view={view}
        session={session}
        draft={draft}
        onClose={closeOverlay}
        onReturnToDirectory={returnToDirectory}
      />
    </>
  );
}

export function App() {
  const session = useGameWebSession(window);
  const previousPhase = useRef(session.phase);
  const focusDirectory = previousPhase.current === 'playing' && session.phase === 'directory';
  useEffect(() => {
    previousPhase.current = session.phase;
  }, [session.phase]);
  if (session.phase === 'booting') return <LoadingBook />;
  if (session.phase === 'blocked') {
    return (
      <BlockedBook
        message={session.message ?? '当前无法取得安全写入权限。'}
        onRetry={session.boot}
      />
    );
  }
  if (session.phase === 'directory' || session.view === null)
    return <DirectoryView session={session} focusOnMount={focusDirectory} />;
  return <PlayingView session={session} view={session.view} />;
}
