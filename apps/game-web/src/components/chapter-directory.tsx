import { useEffect, useRef } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import {
  FIRST_SLICE_CHAPTER_SUMMARY,
  type FirstSliceSaveSlotSummary,
} from '@longzhong/game-runtime';

import { BookDecorations } from './book-frame';

interface ChapterDirectoryProps {
  readonly slots: readonly FirstSliceSaveSlotSummary[];
  readonly busy: boolean;
  readonly message: string | null;
  readonly focusSaveListVersion: number;
  readonly onStart: () => void;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (slotId: SaveSlotId) => void;
}

function unavailableReason(summary: Extract<FirstSliceSaveSlotSummary, { status: 'unavailable' }>) {
  if (summary.reason === 'incompatible') return '版本不兼容';
  if (summary.reason === 'missing') return '存档已不存在';
  return '存档损坏';
}

function SlotCard({
  summary,
  busy,
  primary,
  onLoad,
  onDelete,
}: {
  readonly summary: FirstSliceSaveSlotSummary;
  readonly busy: boolean;
  readonly primary: boolean;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (slotId: SaveSlotId) => void;
}) {
  if (summary.status === 'unavailable') {
    return (
      <article className="slot-card slot-card--unavailable">
        <div>
          <p className="eyebrow">不可用记录</p>
          <h3>{unavailableReason(summary)}</h3>
          <p>为避免错误覆盖，这份记录不会被猜测读取。</p>
        </div>
        <button
          className="text-button danger-text"
          disabled={busy}
          onClick={() => onDelete(summary.slotId)}
        >
          删除记录
        </button>
      </article>
    );
  }
  return (
    <article className="slot-card">
      <div>
        <h3>{summary.sceneTitle}</h3>
        <p>停在这里：{new Date(summary.updatedAtMs).toLocaleString('zh-CN')}</p>
      </div>
      <div className="slot-actions">
        <button
          className={primary ? 'primary-button' : 'secondary-button'}
          disabled={busy}
          onClick={() => onLoad(summary.slotId)}
        >
          继续此处
        </button>
        <button className="text-button" disabled={busy} onClick={() => onDelete(summary.slotId)}>
          删除
        </button>
      </div>
    </article>
  );
}

function DirectoryToolbar() {
  return (
    <header className="directory-toolbar">
      <span>{FIRST_SLICE_CHAPTER_SUMMARY.subtitle}</span>
      <strong>{FIRST_SLICE_CHAPTER_SUMMARY.title}</strong>
    </header>
  );
}

function DirectoryHero() {
  return (
    <figure className="directory-hero media-slot" aria-label="新野晴日与隆中山野建立图">
      <div className="media-slot__wash" aria-hidden="true">
        <span>隆</span>
        <span>中</span>
      </div>
      <figcaption>
        <span>新春山道通往隆中。史页已经写下大势，页边仍留着一处空白。</span>
      </figcaption>
    </figure>
  );
}

export function ChapterDirectory({
  slots,
  busy,
  message,
  focusSaveListVersion,
  onStart,
  onLoad,
  onDelete,
}: ChapterDirectoryProps) {
  const saveListHeading = useRef<HTMLHeadingElement>(null);
  const preferredSlot = slots.find((slot) => slot.status === 'ready')?.slotId;
  useEffect(() => {
    if (focusSaveListVersion > 0) saveListHeading.current?.focus();
  }, [focusSaveListVersion]);
  return (
    <main className="book-stage" aria-labelledby="chapterTitle" aria-busy={busy}>
      <section className="book-spread directory-spread">
        <BookDecorations />
        <DirectoryToolbar />
        <DirectoryHero />
        <div className="directory-intro">
          <p className="chapter-number">{FIRST_SLICE_CHAPTER_SUMMARY.subtitle}</p>
          <h1 id="chapterTitle">{FIRST_SLICE_CHAPTER_SUMMARY.title}</h1>
          <p className="lead-copy">{FIRST_SLICE_CHAPTER_SUMMARY.premise}</p>
        </div>
        <div className="directory-saves" aria-label="已有进度">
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
              <p className="empty-state">这里还没有你的亲历。</p>
            ) : (
              slots.map((slot) => (
                <SlotCard
                  key={slot.slotId}
                  summary={slot}
                  busy={busy}
                  primary={slot.slotId === preferredSlot}
                  onLoad={onLoad}
                  onDelete={onDelete}
                />
              ))
            )}
          </div>
        </div>
        <div className="directory-actions">
          <button
            className={`${preferredSlot === undefined ? 'primary-button' : 'secondary-button'} start-button`}
            disabled={busy}
            onClick={onStart}
          >
            {busy ? '正在翻开…' : FIRST_SLICE_CHAPTER_SUMMARY.startLabel}
          </button>
        </div>
      </section>
    </main>
  );
}
