import type { Act3WorldEventView } from '@longzhong/game-runtime';
import type { WorldResponseDiagnostic } from '../act3-world-session-types';

interface DevelopmentRecord {
  readonly key: string;
  readonly source: string;
  readonly text: string;
}

function systemRecords(events: readonly Act3WorldEventView[]): readonly DevelopmentRecord[] {
  return events.flatMap((event) =>
    event.beats
      .filter((beat) => beat.kind === 'system')
      .map((beat) => ({
        key: `${event.eventId}:${beat.beatIndex}`,
        source: `${event.eventId} · r${event.revision}`,
        text: beat.text,
      })),
  );
}

export function WorldDevelopmentInspector({
  events,
  diagnostic,
}: {
  readonly events: readonly Act3WorldEventView[];
  readonly diagnostic: WorldResponseDiagnostic | null;
}) {
  const records = systemRecords(events).slice(-40);
  return (
    <aside className="development-evidence-inspector" aria-label="开发检查：系统记录">
      <details>
        <summary>
          <span>
            <span>开发检查</span>
            <span className="development-evidence-inspector__summary-detail"> · 系统记录</span>
          </span>
          <strong>{records.length}</strong>
        </summary>
        {diagnostic !== null && (
          <section aria-label="最近一次响应拒绝">
            <h3>最近一次响应拒绝</h3>
            <p>
              <code>{diagnostic.stage}</code> ·{' '}
              {diagnostic.stage === 'local_commit' ? '本地提交 · ' : ''}
              {diagnostic.repairAttempted ? '已自动修复一次' : '未进入自动修复'}
            </p>
            <p>首次未通过：{diagnostic.initialIssue}</p>
            {diagnostic.finalIssue !== undefined && <p>修复后仍未通过：{diagnostic.finalIssue}</p>}
          </section>
        )}
        {records.length === 0 ? (
          <p className="development-evidence-inspector__empty">当前还没有剧情系统判定。</p>
        ) : (
          <ol>
            {records.map((record) => (
              <li key={record.key}>
                <code>{record.source}</code>
                <p>{record.text}</p>
              </li>
            ))}
          </ol>
        )}
      </details>
    </aside>
  );
}
