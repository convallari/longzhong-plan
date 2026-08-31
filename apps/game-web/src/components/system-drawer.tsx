import { useState } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import type { Act3WorldDeleteTarget } from '../act3-world-session-types';
import type { useAct3WorldSession } from '../use-campaign-world-session';
import type { SystemDrawerPauseState } from './system-drawer-lifecycle';
import { WorldSaveRecords } from './world-save-records';

type Session = ReturnType<typeof useAct3WorldSession>;

interface SystemDrawerProps {
  readonly session: Session;
  readonly draft: string;
  readonly pauseState: SystemDrawerPauseState;
  readonly onClose: () => void;
  readonly onWorldChanged: () => void;
  readonly onRetryPause: () => void;
}

function SystemPauseStatus({
  session,
  draft,
  pauseState,
  onRetryPause,
}: Pick<SystemDrawerProps, 'session' | 'draft' | 'pauseState' | 'onRetryPause'>) {
  if (session.phase !== 'playing' || session.view === null) {
    return (
      <section className="system-ledger-section system-status-section">
        <h3>亲历都收在这里</h3>
        <p>从封面开始新亲历；已经留下的记录可以在下方续写或整理。</p>
      </section>
    );
  }
  if (pauseState === 'pausing') {
    return (
      <section className="system-ledger-section system-status-section" aria-live="polite">
        <h3>正在收住现场…</h3>
        <p>正在停稳最后一笔；记录操作会在现场安全暂停后开放。</p>
      </section>
    );
  }
  if (pauseState === 'failed') {
    return (
      <section className="system-ledger-section system-status-section" role="alert">
        <h3>现场还没有停稳</h3>
        <p>为避免在剧情推进时改动记录，存档操作暂时关闭。你可以重新尝试暂停。</p>
        <button className="secondary-button" type="button" onClick={onRetryPause}>
          重新收住现场
        </button>
      </section>
    );
  }
  return (
    <section className="system-ledger-section system-status-section" aria-live="polite">
      <h3>现场已停在这里</h3>
      <p>最后一个有效状态已经保存；合上系统后，从这一笔继续。</p>
      {draft.length > 0 && <p className="warning-note">未写完的话仍留在输入框中。</p>}
    </section>
  );
}

function SystemRecordSection({
  session,
  recordsLocked,
  deleteTarget,
  onCancelDelete,
  onConfirmDelete,
  onLoad,
  onDelete,
}: {
  readonly session: Session;
  readonly recordsLocked: boolean;
  readonly deleteTarget: Act3WorldDeleteTarget | null;
  readonly onCancelDelete: () => void;
  readonly onConfirmDelete: () => void;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}) {
  return (
    <section className="system-ledger-section system-records-section">
      <div className="system-section-heading">
        <h3>亲历记录</h3>
        <p>续写、重读与整理都在这里完成。</p>
      </div>
      {deleteTarget !== null && (
        <div className="system-delete-confirmation" role="group" aria-label="删除亲历确认">
          <strong>确定删除这卷记录？</strong>
          <p>删除后无法恢复，其他亲历不会受到影响。</p>
          <div className="modal-actions">
            <button className="text-button" type="button" onClick={onCancelDelete}>
              取消
            </button>
            <button
              className="danger-button"
              type="button"
              disabled={session.busy || recordsLocked}
              onClick={onConfirmDelete}
            >
              确认删除
            </button>
          </div>
        </div>
      )}
      <WorldSaveRecords
        slots={session.slots}
        activeSlotId={session.activeSlotId}
        busy={session.busy || recordsLocked}
        liveAiAvailable={session.aiMode === 'live'}
        onLoad={onLoad}
        onDelete={onDelete}
      />
    </section>
  );
}

function SystemAudioSettings({ session }: { readonly session: Session }) {
  return (
    <section className="system-ledger-section system-ledger-section--audio">
      <h3>声音</h3>
      <label className="audio-setting">
        <span>背景音乐量 {Math.round(session.audioSettings.musicVolume * 100)}%</span>
        <input
          type="range"
          min="0"
          max="100"
          value={Math.round(session.audioSettings.musicVolume * 100)}
          onChange={(event) => session.setMusicVolume(Number(event.target.value) / 100)}
        />
      </label>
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
        {session.audioSettings.muted ? '恢复声音' : '一键静音'}
      </button>
      <button
        className="secondary-button"
        type="button"
        disabled={session.audioSettings.muted || session.audioSettings.effectsVolume === 0}
        onClick={() => session.playAudioCue('commandConfirmed')}
      >
        试听效果音
      </button>
    </section>
  );
}

function SystemPlayingActions({
  session,
  onClose,
  onReturnToOpening,
}: Pick<SystemDrawerProps, 'session' | 'onClose'> & { readonly onReturnToOpening: () => void }) {
  if (session.phase !== 'playing' || session.view === null) return null;
  return (
    <div className="system-primary-actions">
      <button className="primary-button" type="button" onClick={onClose}>
        回到现场
      </button>
      <button
        className="text-button"
        type="button"
        disabled={session.busy}
        onClick={onReturnToOpening}
      >
        返回开篇首页
      </button>
    </div>
  );
}

export function SystemDrawer({
  session,
  draft,
  pauseState,
  onClose,
  onWorldChanged,
  onRetryPause,
}: SystemDrawerProps) {
  const [deleteTarget, setDeleteTarget] = useState<Act3WorldDeleteTarget | null>(null);
  const recordsLocked = session.phase === 'playing' && pauseState !== 'paused';
  const responseStatus =
    session.message ??
    (session.aiMode === 'live' ? null : '眼下人物无法回应，暂时不能开始或续写亲历。');

  const loadRecord = async (slotId: SaveSlotId) => {
    if (recordsLocked) return;
    if (await session.load(slotId)) onWorldChanged();
  };
  const confirmDelete = async () => {
    if (deleteTarget === null || recordsLocked) return;
    if (await session.deleteSlot(deleteTarget)) setDeleteTarget(null);
  };
  const requestDelete = (target: Act3WorldDeleteTarget) => {
    session.playAudioCue('uiModalOpen');
    setDeleteTarget(target);
  };
  const cancelDelete = () => {
    session.playAudioCue('uiCancelSoft');
    setDeleteTarget(null);
  };
  const returnToOpening = async () => {
    if (await session.returnToDirectory()) onWorldChanged();
  };
  const retryAvailability = async () => {
    await session.boot(true);
    onWorldChanged();
  };

  return (
    <div className="system-drawer">
      <SystemPauseStatus
        session={session}
        draft={draft}
        pauseState={pauseState}
        onRetryPause={onRetryPause}
      />

      {responseStatus !== null && (
        <p
          id="system-response-status"
          className="status-message status-message--error"
          role="alert"
        >
          {responseStatus}
        </p>
      )}

      <SystemRecordSection
        session={session}
        recordsLocked={recordsLocked}
        deleteTarget={deleteTarget}
        onCancelDelete={cancelDelete}
        onConfirmDelete={() => void confirmDelete()}
        onLoad={(slotId) => void loadRecord(slotId)}
        onDelete={requestDelete}
      />

      <SystemAudioSettings session={session} />

      {session.aiMode !== 'live' && (
        <button className="secondary-button" type="button" onClick={() => void retryAvailability()}>
          重新检查人物回应
        </button>
      )}

      <SystemPlayingActions
        session={session}
        onClose={onClose}
        onReturnToOpening={() => void returnToOpening()}
      />
    </div>
  );
}
