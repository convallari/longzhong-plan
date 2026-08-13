import { useEffect, useRef } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import type { Act3WorldDirectorySlot } from '../act3-world-session-types';
import { BookFrame } from './book-frame';

interface WorldChapterDirectoryProps {
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly busy: boolean;
  readonly message: string | null;
  readonly focusSaveListVersion: number;
  readonly liveAiAvailable: boolean;
  readonly onStart: () => void;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (slotId: SaveSlotId) => void;
}

function UnavailableSlotCard({
  slotId,
  title,
  description,
  busy,
  onDelete,
}: {
  readonly slotId: SaveSlotId;
  readonly title: string;
  readonly description: string;
  readonly busy: boolean;
  readonly onDelete: (slotId: SaveSlotId) => void;
}) {
  return (
    <article className="slot-card slot-card--unavailable">
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <button
        className="text-button danger-text"
        type="button"
        disabled={busy}
        onClick={() => onDelete(slotId)}
      >
        删除
      </button>
    </article>
  );
}

function SlotCard({
  slot,
  busy,
  liveAiAvailable,
  primary,
  onLoad,
  onDelete,
}: {
  readonly slot: Act3WorldDirectorySlot;
  readonly busy: boolean;
  readonly liveAiAvailable: boolean;
  readonly primary: boolean;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (slotId: SaveSlotId) => void;
}) {
  if (slot.kind === 'legacy') {
    return (
      <UnavailableSlotCard
        slotId={slot.slotId}
        title="旧试玩记录"
        description="属于已移除的固定流程，不会迁移成当前经历。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  if (!slot.readable) {
    return (
      <UnavailableSlotCard
        slotId={slot.slotId}
        title="无法读取的记录"
        description="这份记录本身有问题；其它记录和新游戏不受影响。你可以保留它，或自行删除。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  if (!slot.compatible) {
    return (
      <UnavailableSlotCard
        slotId={slot.slotId}
        title="不可继续的旧记录"
        description="不会猜测读取，也不会混入当前世界。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  return (
    <article className="slot-card">
      <div>
        <h3>{slot.completed ? '两顾已收束' : '上次亲历'}</h3>
        <p>
          {slot.paused ? '已暂停' : '停在现场'} ·{' '}
          {new Date(slot.updatedAtMs).toLocaleString('zh-CN')}
        </p>
      </div>
      <div className="slot-actions">
        <button
          className={primary ? 'primary-button' : 'secondary-button'}
          type="button"
          disabled={busy || !liveAiAvailable}
          onClick={() => onLoad(slot.slotId)}
        >
          继续
        </button>
        <button
          className="text-button"
          type="button"
          disabled={busy}
          onClick={() => onDelete(slot.slotId)}
        >
          删除
        </button>
      </div>
    </article>
  );
}

export function WorldChapterDirectory({
  slots,
  busy,
  message,
  focusSaveListVersion,
  liveAiAvailable,
  onStart,
  onLoad,
  onDelete,
}: WorldChapterDirectoryProps) {
  const saveListHeading = useRef<HTMLHeadingElement>(null);
  const preferredSlot = slots.find((slot) => slot.kind === 'world-v6' && slot.compatible)?.slotId;
  useEffect(() => {
    if (focusSaveListVersion > 0) saveListHeading.current?.focus();
  }, [focusSaveListVersion]);
  return (
    <BookFrame label="第三幕：两顾空山" className="directory-spread">
      <header className="directory-toolbar">
        <span>第三幕</span>
        <strong>两顾空山</strong>
      </header>
      <figure className="directory-hero media-slot" aria-label="新野通往隆中的山路">
        <div className="media-slot__wash" aria-hidden="true">
          <span>隆</span>
          <span>中</span>
        </div>
        <figcaption>徐庶荐贤之后，你随刘备从新野走向隆中。</figcaption>
      </figure>

      <section className="directory-intro">
        <p className="chapter-number">第三幕</p>
        <h1 id="chapterTitle">两顾空山</h1>
        <p className="lead-copy">
          你是刘备帐下未留名的亲卫。两次来访都不会见到孔明；沿途如何发展、人物如何回应，则取决于现场和你的行动。
        </p>
      </section>

      <section className="directory-saves" aria-label="亲历记录">
        <header>
          <p className="eyebrow">已有亲历</p>
          <h2 ref={saveListHeading} tabIndex={-1}>
            继续上次亲历
          </h2>
        </header>
        {message !== null && (
          <p className="status-message status-message--error" role="alert">
            {message}
          </p>
        )}
        <div className="slot-list">
          {slots.length === 0 ? (
            <p className="empty-state">还没有记录。</p>
          ) : (
            slots.map((slot) => (
              <SlotCard
                key={`${slot.kind}.${slot.slotId}`}
                slot={slot}
                busy={busy}
                liveAiAvailable={liveAiAvailable}
                primary={slot.slotId === preferredSlot}
                onLoad={onLoad}
                onDelete={onDelete}
              />
            ))
          )}
        </div>
      </section>

      <div className="directory-actions">
        <button
          className={`${preferredSlot === undefined ? 'primary-button' : 'secondary-button'} start-button`}
          type="button"
          disabled={busy || !liveAiAvailable}
          onClick={onStart}
        >
          {busy ? '正在进入…' : liveAiAvailable ? '从准备启程开始' : '连接真实 AI 后开始'}
        </button>
      </div>
    </BookFrame>
  );
}
