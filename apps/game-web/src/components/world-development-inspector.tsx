import type { Act3WorldEventView } from '@longzhong/game-runtime';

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
}: {
  readonly events: readonly Act3WorldEventView[];
}) {
  const records = systemRecords(events).slice(-40);
  return (
    <aside className="development-evidence-inspector" aria-label="开发检查：系统记录">
      <details open>
        <summary>
          <span>开发检查 · 系统记录</span>
          <strong>{records.length}</strong>
        </summary>
        {records.length === 0 ? (
          <p className="development-evidence-inspector__empty">当前还没有系统判定。</p>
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
