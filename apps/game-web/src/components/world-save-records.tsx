import type { SaveSlotId } from '@longzhong/contracts';

import type { Act3WorldDeleteTarget, Act3WorldDirectorySlot } from '../act3-world-session-types';

interface WorldSaveRecordsProps {
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly activeSlotId: SaveSlotId | null;
  readonly busy: boolean;
  readonly liveAiAvailable: boolean;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}

function recordTime(updatedAtMs: number | null): string {
  return updatedAtMs === null ? '时间未知' : new Date(updatedAtMs).toLocaleString('zh-CN');
}

function UnavailableRecord({
  slot,
  busy,
  onDelete,
}: {
  readonly slot: Act3WorldDirectorySlot;
  readonly busy: boolean;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}) {
  const unreadable = !slot.readable;
  return (
    <article className="slot-card slot-card--unavailable">
      <span className="slot-card__index" aria-hidden="true">
        {unreadable ? '异常' : '旧档'}
      </span>
      <div className="slot-card__copy">
        <h4>{unreadable ? '无法读取的记录' : '不可继续的旧记录'}</h4>
        <p>
          {unreadable
            ? '这份记录本身有问题；其他亲历不会受到影响。'
            : '这卷来自旧版，不会猜测读取或混入当前世界。'}
        </p>
      </div>
      <button
        className="text-button danger-text"
        type="button"
        disabled={busy}
        onClick={() => onDelete({ kind: slot.kind, slotId: slot.slotId })}
      >
        删除
      </button>
    </article>
  );
}

function ReadableRecord({
  slot,
  active,
  busy,
  liveAiAvailable,
  onLoad,
  onDelete,
}: {
  readonly slot: Act3WorldDirectorySlot;
  readonly active: boolean;
  readonly busy: boolean;
  readonly liveAiAvailable: boolean;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}) {
  const activeDescriptionId = `active-record-${slot.slotId}`;
  return (
    <article className="slot-card" data-record-state={active ? 'current' : 'stored'}>
      <span className="slot-card__index" aria-hidden="true">
        {active ? '当前' : slot.completed ? '成卷' : '续写'}
      </span>
      <div className="slot-card__copy">
        <h4>{slot.completed ? '六幕传记已成' : '六幕亲历记录'}</h4>
        <p>
          {active ? '正停在系统打开前的现场' : slot.paused ? '已停稳' : '停在现场'} ·{' '}
          {recordTime(slot.updatedAtMs)}
        </p>
        {active && <p id={activeDescriptionId}>先返回开篇首页，才可以删除当前亲历。</p>}
      </div>
      <div className="slot-actions">
        <button
          className="secondary-button"
          type="button"
          disabled={busy || !liveAiAvailable || active}
          aria-describedby={!liveAiAvailable ? 'system-response-status' : undefined}
          onClick={() => onLoad(slot.slotId)}
        >
          {active ? '当前亲历' : slot.completed ? '重读小传' : '续写'}
        </button>
        <button
          className="text-button"
          type="button"
          disabled={busy || active}
          aria-describedby={active ? activeDescriptionId : undefined}
          onClick={() => onDelete({ kind: slot.kind, slotId: slot.slotId })}
        >
          删除
        </button>
      </div>
    </article>
  );
}

export function WorldSaveRecords({
  slots,
  activeSlotId,
  busy,
  liveAiAvailable,
  onLoad,
  onDelete,
}: WorldSaveRecordsProps) {
  if (slots.length === 0) {
    return <p className="empty-state">还没有亲历记录。合上系统，从封面翻开第一幕。</p>;
  }
  return (
    <div className="slot-list system-record-list">
      {slots.map((slot) =>
        slot.readable && slot.compatible ? (
          <ReadableRecord
            key={`${slot.kind}.${slot.slotId}`}
            slot={slot}
            active={slot.slotId === activeSlotId}
            busy={busy}
            liveAiAvailable={liveAiAvailable}
            onLoad={onLoad}
            onDelete={onDelete}
          />
        ) : (
          <UnavailableRecord
            key={`${slot.kind}.${slot.slotId}`}
            slot={slot}
            busy={busy}
            onDelete={onDelete}
          />
        ),
      )}
    </div>
  );
}
