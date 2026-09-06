import { useEffect, useRef } from 'react';

import { BookFrame } from './book-frame';

interface WorldChapterDirectoryProps {
  readonly busy: boolean;
  readonly message: string | null;
  readonly focusOnMount: boolean;
  readonly liveAiAvailable: boolean;
  readonly onStart: () => void;
}

function DirectoryPrimaryAction({
  busy,
  message,
  focusOnMount,
  liveAiAvailable,
  onStart,
}: WorldChapterDirectoryProps) {
  const startButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focusOnMount) startButton.current?.focus();
  }, [focusOnMount]);
  return (
    <section className="directory-primary-action" aria-label="翻开第一幕">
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
          ref={startButton}
          className="primary-button start-button"
          type="button"
          disabled={busy || !liveAiAvailable}
          aria-describedby={!liveAiAvailable ? 'directory-response-status' : undefined}
          onClick={onStart}
        >
          {busy ? '正在翻开…' : '从新野试锋开始'}
        </button>
      </div>
    </section>
  );
}

export function WorldChapterDirectory(props: WorldChapterDirectoryProps) {
  return (
    <BookFrame label="六幕连续章：隆中对" className="directory-spread">
      <header className="directory-toolbar">
        <span>六幕连续章</span>
        <strong>从新野到博望</strong>
      </header>
      <figure
        className="directory-cover-art campaign-art campaign-art--opening"
        aria-label="隆中对题字"
      >
        <img src="/assets/art/lz_chapter_start_title_v001.png" alt="水墨题字隆中对" />
      </figure>

      <section className="directory-intro">
        <p className="chapter-number">刘备帐下 · 无名亲卫</p>
        <h1 id="chapterTitle">无名亲卫的六幕亲历</h1>
        <p className="lead-copy">
          你是刘备帐下一名无名亲卫。大势自有归处；你核验过什么、承担过什么、是否守住职责，会改变人物的判断、现场的代价和最后写成的小传。
        </p>
      </section>

      <section className="directory-chapter-brief" aria-label="章节介绍">
        <div className="directory-mission">
          <h2>入场之前</h2>
          <p>
            进入现场后，只需先分清亲眼所见与推断，再决定开口、行动、拒绝还是补救。你不替谋士定策，也不夺名将之功。
          </p>
          <p className="directory-mission__result">
            人物会依照真正发生的事形成记忆；职责和四项记录可随时在“目标”查看。
          </p>
        </div>
      </section>

      <DirectoryPrimaryAction {...props} />
    </BookFrame>
  );
}
