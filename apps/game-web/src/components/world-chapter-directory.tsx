import { useEffect, useRef } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import type { Act3WorldDirectorySlot } from '../act3-world-session-types';
import { BookDecorations } from './book-frame';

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
  eyebrow,
  title,
  description,
  busy,
  onDelete,
}: {
  readonly slotId: SaveSlotId;
  readonly eyebrow: string;
  readonly title: string;
  readonly description: string;
  readonly busy: boolean;
  readonly onDelete: (slotId: SaveSlotId) => void;
}) {
  return (
    <article className="slot-card slot-card--unavailable">
      <div>
        <p className="eyebrow">{eyebrow}</p>
        <h3>{title}</h3>
        <p>{description}</p>
      </div>
      <button
        className="text-button danger-text"
        type="button"
        disabled={busy}
        onClick={() => onDelete(slotId)}
      >
        删除旧记录
      </button>
    </article>
  );
}

function WorldSlotCard({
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
        eyebrow="旧试玩记录"
        title="draft-005 · 不迁移"
        description="它属于旧固定流程，不会被伪装成你在新世界中的经历。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  if (!slot.compatible) {
    return (
      <UnavailableSlotCard
        slotId={slot.slotId}
        eyebrow="旧世界模拟记录"
        title="旧模板时期记录 · 不迁移"
        description="其中可能含有固定回复和抢跑事件，不会继续混入真实 AI 世界。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  return (
    <article className="slot-card">
      <div>
        <p className="eyebrow">世界状态 v3</p>
        <h3>{slot.completed ? '两顾已经收束' : '两顾空山 · 连续现场'}</h3>
        <p>
          {slot.paused ? '世界已冻结' : '上次停在现场'} ·{' '}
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
          继续此处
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

function DirectorySlotList({
  slots,
  busy,
  liveAiAvailable,
  preferredSlot,
  onLoad,
  onDelete,
}: {
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly busy: boolean;
  readonly liveAiAvailable: boolean;
  readonly preferredSlot: SaveSlotId | undefined;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (slotId: SaveSlotId) => void;
}) {
  if (slots.length === 0) {
    return <p className="empty-state">这里还没有世界状态 v3 的亲历。</p>;
  }
  return slots.map((slot) => (
    <WorldSlotCard
      key={`${slot.kind}.${slot.slotId}`}
      slot={slot}
      busy={busy}
      liveAiAvailable={liveAiAvailable}
      primary={slot.slotId === preferredSlot}
      onLoad={onLoad}
      onDelete={onDelete}
    />
  ));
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
  const preferredSlot = slots.find((slot) => slot.kind === 'world-v3' && slot.compatible)?.slotId;
  useEffect(() => {
    if (focusSaveListVersion > 0) saveListHeading.current?.focus();
  }, [focusSaveListVersion]);
  return (
    <main className="book-stage" aria-labelledby="chapterTitle" aria-busy={busy}>
      <section className="book-spread directory-spread world-directory-spread">
        <BookDecorations />
        <header className="directory-toolbar">
          <span>第三幕规范入口 · 前两幕尚待接入</span>
          <strong>两顾空山</strong>
        </header>
        <figure className="directory-hero media-slot" aria-label="新野至隆中的山路">
          <div className="media-slot__wash" aria-hidden="true">
            <span>两</span>
            <span>顾</span>
          </div>
          <figcaption>
            <span>徐庶荐贤之后，来路、礼数和每一次回答都由眼前发生的事接续。</span>
          </figcaption>
        </figure>
        <div className="directory-intro">
          <p className="chapter-number">第三幕 · 正式世界模拟样例</p>
          <h1 id="chapterTitle">两顾空山</h1>
          <p className="lead-copy">
            你是刘备帐下未留名的亲卫。两次来访不会见到孔明，但如何走到那里、谁如何理解你、途中发生什么，都不再沿固定选项推进。
          </p>
        </div>
        <div className="directory-saves" aria-label="已有进度">
          <header>
            <p className="eyebrow">已有亲历</p>
            <h2 ref={saveListHeading} tabIndex={-1}>
              回到最后一个有效现场
            </h2>
          </header>
          {message !== null && (
            <p className="status-message status-message--error" role="alert">
              {message}
            </p>
          )}
          <div className="slot-list">
            <DirectorySlotList
              slots={slots}
              busy={busy}
              liveAiAvailable={liveAiAvailable}
              preferredSlot={preferredSlot}
              onLoad={onLoad}
              onDelete={onDelete}
            />
          </div>
        </div>
        <div className="directory-actions">
          <button
            className={`${preferredSlot === undefined ? 'primary-button' : 'secondary-button'} start-button`}
            type="button"
            disabled={busy || !liveAiAvailable}
            onClick={onStart}
          >
            {busy ? '正在进入现场…' : liveAiAvailable ? '从荐贤后的准备开始' : '连接真实 AI 后开始'}
          </button>
        </div>
      </section>
    </main>
  );
}
