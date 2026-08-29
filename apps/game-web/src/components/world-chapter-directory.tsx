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
      <div className="directory-primary-action__copy">
        <strong>翻开第一幕</strong>
        <p>从新野的一份亲卫差事开始，写下这段无人预知的亲历。</p>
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
        className="directory-hero media-slot campaign-art campaign-art--opening"
        aria-label="隆中对题字"
      >
        <img src="/assets/art/lz_chapter_start_title_v001.png" alt="水墨题字隆中对" />
      </figure>

      <section className="directory-intro">
        <p className="chapter-number">刘备帐下 · 无名亲卫</p>
        <h1 id="chapterTitle">你将如何被写进这段历史</h1>
        <p className="lead-copy">
          新野风声渐紧，博望的火尚未燃起。你不替谋士定策，也不夺名将之功；但每一次核验、传令、守责与补救，都会被人物记住。六幕之后，这些痕迹才会写成你的亲卫小传。
        </p>
      </section>

      <DirectoryPrimaryAction {...props} />
    </BookFrame>
  );
}
