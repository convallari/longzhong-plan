import { useEffect, useRef } from 'react';
import type { SaveSlotId } from '@longzhong/contracts';

import type { Act3WorldDeleteTarget, Act3WorldDirectorySlot } from '../act3-world-session-types';
import { BookFrame } from './book-frame';

interface WorldChapterDirectoryProps {
  readonly slots: readonly Act3WorldDirectorySlot[];
  readonly busy: boolean;
  readonly message: string | null;
  readonly focusSaveListVersion: number;
  readonly liveAiAvailable: boolean;
  readonly onStart: () => void;
  readonly onStartFromAct3?: () => void;
  readonly onLoad: (slotId: SaveSlotId) => void;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}

function UnavailableSlotCard({
  kind,
  slotId,
  title,
  description,
  busy,
  onDelete,
}: {
  readonly kind: Act3WorldDeleteTarget['kind'];
  readonly slotId: SaveSlotId;
  readonly title: string;
  readonly description: string;
  readonly busy: boolean;
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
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
        onClick={() => onDelete({ kind, slotId })}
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
  readonly onDelete: (target: Act3WorldDeleteTarget) => void;
}) {
  if (slot.kind !== 'world-v7') {
    return (
      <UnavailableSlotCard
        kind={slot.kind}
        slotId={slot.slotId}
        title="旧试玩记录"
        description="属于旧第三幕试玩或已移除流程；可保留或删除，但不会迁移成六幕经历。"
        busy={busy}
        onDelete={onDelete}
      />
    );
  }
  const unavailable = !slot.readable
    ? {
        title: '无法读取的记录',
        description: '这份记录本身有问题；其它记录和新游戏不受影响。你可以保留它，或自行删除。',
      }
    : !slot.compatible
      ? { title: '不可继续的旧记录', description: '不会猜测读取，也不会混入当前世界。' }
      : null;
  if (unavailable !== null)
    return (
      <UnavailableSlotCard
        kind={slot.kind}
        slotId={slot.slotId}
        title={unavailable.title}
        description={unavailable.description}
        busy={busy}
        onDelete={onDelete}
      />
    );
  return (
    <article className="slot-card">
      <div>
        <h3>{slot.completed ? '六幕传记已成' : '六幕亲历记录'}</h3>
        <p>
          {slot.paused ? '已暂停' : '停在现场'} ·{' '}
          {slot.updatedAtMs === null
            ? '时间未知'
            : new Date(slot.updatedAtMs).toLocaleString('zh-CN')}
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
          onClick={() => onDelete({ kind: slot.kind, slotId: slot.slotId })}
        >
          删除
        </button>
      </div>
    </article>
  );
}

function DirectoryActions({
  preferredSlot,
  busy,
  liveAiAvailable,
  onStart,
  onStartFromAct3,
}: Pick<WorldChapterDirectoryProps, 'busy' | 'liveAiAvailable' | 'onStart' | 'onStartFromAct3'> & {
  readonly preferredSlot: SaveSlotId | undefined;
}) {
  return (
    <div className="directory-actions">
      <button
        className={`${preferredSlot === undefined ? 'primary-button' : 'secondary-button'} start-button`}
        type="button"
        disabled={busy || !liveAiAvailable}
        onClick={onStart}
      >
        {busy ? '正在进入…' : liveAiAvailable ? '从新野试锋开始' : '连接真实 AI 后开始'}
      </button>
      {onStartFromAct3 !== undefined && (
        <button
          className="secondary-button start-button"
          type="button"
          disabled={busy || !liveAiAvailable}
          onClick={onStartFromAct3}
        >
          {busy ? '正在进入…' : '从第三幕（两顾）开始'}
        </button>
      )}
    </div>
  );
}

export function WorldChapterDirectory({
  slots,
  busy,
  message,
  focusSaveListVersion,
  liveAiAvailable,
  onStart,
  onStartFromAct3,
  onLoad,
  onDelete,
}: WorldChapterDirectoryProps) {
  const saveListHeading = useRef<HTMLHeadingElement>(null);
  const preferredSlot = slots.find((slot) => slot.kind === 'world-v7' && slot.compatible)?.slotId;
  useEffect(() => {
    if (focusSaveListVersion > 0) saveListHeading.current?.focus();
  }, [focusSaveListVersion]);
  return (
    <BookFrame label="六幕连续章：隆中对" className="directory-spread">
      <header className="directory-toolbar">
        <span>六幕连续章</span>
        <strong>新野试锋 · 临岐荐贤 · 两顾三顾 · 火照博望</strong>
      </header>
      <figure
        className="directory-hero media-slot campaign-art campaign-art--opening"
        aria-label="新野晨景"
      >
        <img src="/assets/art/lz_act00_newye_establishing_v001.png" alt="晨光中的新野军营与田野" />
        <figcaption>你已经适应军中生活，将以刘备帐下无名亲卫的身份走完六幕。</figcaption>
      </figure>

      <section className="directory-intro">
        <p className="chapter-number">第一幕至第六幕</p>
        <h1 id="chapterTitle">无名亲卫的六幕亲历</h1>
        <p className="lead-copy">
          你不替谋士定策，也不夺名将之功；核验、传令、守责和补救会被人物记住，并最终写成《无名亲卫小传》。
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

      <DirectoryActions
        preferredSlot={preferredSlot}
        busy={busy}
        liveAiAvailable={liveAiAvailable}
        onStart={onStart}
        {...(onStartFromAct3 === undefined ? {} : { onStartFromAct3 })}
      />
    </BookFrame>
  );
}
