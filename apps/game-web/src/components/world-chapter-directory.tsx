import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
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
      <span className="slot-card__index" aria-hidden="true">
        {kind === 'world-v8' ? '异常' : '旧档'}
      </span>
      <div className="slot-card__copy">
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
    <article className="slot-card" data-record-state={slot.completed ? 'complete' : 'active'}>
      <span className="slot-card__index" aria-hidden="true">
        {slot.completed ? '成卷' : '续写'}
      </span>
      <div className="slot-card__copy">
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
          aria-describedby={!liveAiAvailable ? 'directory-response-status' : undefined}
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

function DirectoryPrimaryAction({
  preferredSlot,
  busy,
  message,
  liveAiAvailable,
  onStart,
  onLoad,
}: Pick<
  WorldChapterDirectoryProps,
  'busy' | 'message' | 'liveAiAvailable' | 'onStart' | 'onLoad'
> & {
  readonly preferredSlot: SaveSlotId | undefined;
}) {
  const continuing = preferredSlot !== undefined;
  return (
    <section className="directory-primary-action" aria-label="落笔处">
      <div className="directory-primary-action__copy">
        <strong>{continuing ? '接续上次落笔' : '从第一笔开始'}</strong>
        <p>{continuing ? '最近一卷已经停在可续写处。' : '从新野的第一份亲卫差事写起。'}</p>
      </div>
      {message !== null && (
        <p
          id="directory-response-status"
          className="status-message status-message--error"
          role="alert"
        >
          {message}
        </p>
      )}
      <div className="directory-primary-action__buttons">
        <button
          className="primary-button start-button"
          type="button"
          disabled={busy || !liveAiAvailable}
          aria-describedby={!liveAiAvailable ? 'directory-response-status' : undefined}
          onClick={() => (preferredSlot === undefined ? onStart() : onLoad(preferredSlot))}
        >
          {busy ? '正在翻检…' : preferredSlot === undefined ? '从新野试锋开始' : '续写最近亲历'}
        </button>
        {continuing && (
          <button
            className="text-button"
            type="button"
            disabled={busy || !liveAiAvailable}
            aria-describedby={!liveAiAvailable ? 'directory-response-status' : undefined}
            onClick={onStart}
          >
            另起一卷
          </button>
        )}
      </div>
    </section>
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
  const preferredSlot = slots.find((slot) => slot.kind === 'world-v8' && slot.compatible)?.slotId;
  const directoryMode = slots.length === 0 ? 'fresh' : 'returning';
  useEffect(() => {
    if (focusSaveListVersion > 0) saveListHeading.current?.focus();
  }, [focusSaveListVersion]);
  return (
    <BookFrame
      label="六幕连续章：隆中对"
      className={`directory-spread directory-spread--${directoryMode}`}
    >
      <header className="directory-toolbar">
        <span>六幕连续章</span>
        <strong>自新野落笔，至博望成卷</strong>
      </header>
      <figure
        className="directory-hero media-slot campaign-art campaign-art--opening"
        aria-label="隆中对题字"
      >
        <img src="/assets/art/lz_chapter_start_title_v001.png" alt="水墨题字隆中对" />
        <figcaption>以刘备帐下无名亲卫的身份，从新野写到博望。</figcaption>
      </figure>

      <section className="directory-intro">
        <p className="chapter-number">刘备帐下 · 无名亲卫</p>
        <h1 id="chapterTitle">无名亲卫的六幕亲历</h1>
        <p className="lead-copy">
          你不替谋士定策，也不夺名将之功；核验、传令、守责和补救会被人物记住，并最终写成《无名亲卫小传》。
        </p>
      </section>

      <DirectoryPrimaryAction
        preferredSlot={preferredSlot}
        busy={busy}
        message={message}
        liveAiAvailable={liveAiAvailable}
        onStart={onStart}
        onLoad={onLoad}
      />
      <DirectorySaveIndex
        slots={slots}
        headingRef={saveListHeading}
        busy={busy}
        liveAiAvailable={liveAiAvailable}
        preferredSlot={preferredSlot}
        onLoad={onLoad}
        onDelete={onDelete}
      />
    </BookFrame>
  );
}

function DirectorySaveIndex({
  slots,
  headingRef,
  busy,
  liveAiAvailable,
  preferredSlot,
  onLoad,
  onDelete,
}: Pick<
  WorldChapterDirectoryProps,
  'slots' | 'busy' | 'liveAiAvailable' | 'onLoad' | 'onDelete'
> & {
  readonly headingRef: RefObject<HTMLHeadingElement | null>;
  readonly preferredSlot: SaveSlotId | undefined;
}) {
  return (
    <section
      className={slots.length === 0 ? 'directory-saves directory-saves--empty' : 'directory-saves'}
      aria-label="亲历记录"
    >
      <header>
        <p className="eyebrow">{slots.length === 0 ? '卷首索引' : '已有亲历'}</p>
        <h2 ref={headingRef} tabIndex={-1}>
          {slots.length === 0 ? '第一笔之后，亲历会收在这里' : '继续上次亲历'}
        </h2>
      </header>
      <div className="slot-list">
        {slots.length === 0 ? (
          <p className="empty-state empty-state--record">
            进入第一幕后，你写下的第一笔会收在这里。
          </p>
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
  );
}
