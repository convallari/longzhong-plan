import { useEffect, useRef } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';
import type { FirstSliceSaveSlotSummary } from '@longzhong/game-runtime';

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
        <p className="eyebrow">自动存档</p>
        <h3>{summary.sceneTitle}</h3>
        <p>上次进度：{new Date(summary.updatedAtMs).toLocaleString('zh-CN')}</p>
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
      <span>第三十五回—第三十九回</span>
      <strong>序章 · 新野</strong>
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
        <span className="eyebrow">序言建立图</span>
        <span>正式插图未交付时，保留已确认的大图安全区。</span>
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
        <DirectoryToolbar />
        <DirectoryHero />
        <div className="directory-intro">
          <p className="chapter-number">章一 · 新野</p>
          <h1 id="chapterTitle">隆中对</h1>
          <p className="lead-copy">
            天下纷争未定，第三次访贤将近。你会从一项明确交办开始，让人物记住你真正做过的事。
          </p>
        </div>
        <div className="directory-saves" aria-label="已有进度">
          <header>
            <p className="eyebrow">已有进度</p>
            <h2 ref={saveListHeading} tabIndex={-1}>
              从自动存档继续
            </h2>
          </header>
          {message !== null && (
            <p className="status-message status-message--error" role="alert">
              {message}
            </p>
          )}
          <div className="slot-list">
            {slots.length === 0 ? (
              <p className="empty-state">这里还没有进度。开始后，每次有效行动都会自动保存。</p>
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
            {busy ? '正在准备…' : '进入新野'}
          </button>
        </div>
      </section>
    </main>
  );
}
