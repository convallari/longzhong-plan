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
          你是刘备帐下一名无名亲卫。历史的大势自有归处，但你核验过什么、承担过什么、是否守住职责，都会改变人物的判断、现场的代价，以及最后写成的小传。
        </p>
      </section>

      <section className="directory-chapter-brief" aria-label="章节介绍">
        <div className="directory-mission">
          <h2>本章任务</h2>
          <p>
            在六幕现场中辨明事实、回应人物托付并亲自完成职责；你可以追问、行动、拒绝或补救，但不替谋士定策，也不夺名将之功。
          </p>
          <p className="directory-mission__result">
            每次选择都会留下人物记忆、未决情报、现场办法或真实代价。
          </p>
        </div>

        <div className="directory-metrics" aria-labelledby="directoryMetricsTitle">
          <h2 id="directoryMetricsTitle">四项亲卫记录 · 初始均为 50</h2>
          <dl className="directory-metric-list">
            <div>
              <dt>洞察</dt>
              <dd>核验事实，分清所见与推断</dd>
            </div>
            <div>
              <dt>身手</dt>
              <dd>亲自完成职责内的行动</dd>
            </div>
            <div>
              <dt>协同</dt>
              <dd>衔接人员、时序、信号与交接</dd>
            </div>
            <div>
              <dt>信义</dt>
              <dd>如实守诺，不越权、不冒功</dd>
            </div>
          </dl>
        </div>
      </section>

      <DirectoryPrimaryAction {...props} />
    </BookFrame>
  );
}
