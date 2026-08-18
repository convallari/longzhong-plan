import type { Act3WorldRuntimeView } from '@longzhong/game-runtime';

interface BookDrawerContentProps {
  readonly view: Act3WorldRuntimeView | null;
}

export function OriginalTextDrawer({ view }: BookDrawerContentProps) {
  if (view === null || view.originalTextEntries.length === 0) {
    return <p className="empty-state">进入一幕之后，这里会显示包含本幕的完整原著回目。</p>;
  }
  return (
    <div className="original-text-list">
      {view.originalTextEntries.map((entry) => (
        <article className="original-text-entry" key={entry.originalTextId}>
          <header className="original-text-entry__heading">
            <p className="eyebrow">{entry.title}</p>
            <h3>{entry.sourceChapterTitle}</h3>
            <p className="original-text-entry__scope">{entry.scopeNote}</p>
          </header>
          <div className="original-text-entry__body">
            {entry.paragraphs.map((paragraph, index) => (
              <p
                className={paragraph.includes('\n') ? 'original-text-entry__verse' : undefined}
                key={`${entry.originalTextId}.${index}`}
              >
                {paragraph}
              </p>
            ))}
          </div>
          <footer className="original-text-entry__source">
            <p>
              {entry.sourceWork} · {entry.sourceChapter} · {entry.sourceEdition}
            </p>
            <a href={entry.sourceUrl} target="_blank" rel="noreferrer">
              查看固定校本来源
            </a>
          </footer>
        </article>
      ))}
    </div>
  );
}

export function GoalDrawer({ view }: BookDrawerContentProps) {
  if (view === null) return <p className="empty-state">进入现场后，这里会显示眼下目标与职责。</p>;
  return (
    <div className="drawer-list">
      <article className="drawer-card drawer-card--current">
        <h3>
          {view.act.label} · {view.act.title}
        </h3>
        <p>{view.location.description}</p>
      </article>
      <section>
        <h3>四项记录</h3>
        <div className="drawer-metrics">
          {view.metrics.map((metric) => (
            <article className="drawer-card" key={metric.metricId}>
              <span>{metric.label}</span>
              <strong>{metric.value}</strong>
            </article>
          ))}
        </div>
        {view.recentMetricEvidence.slice(-4).map((evidence) => (
          <p className="metric-evidence" key={evidence.evidenceId}>
            {evidence.metricLabel} {evidence.delta > 0 ? '+' : ''}
            {evidence.delta}：{evidence.reason}
          </p>
        ))}
      </section>
      <section>
        <h3>当前职责</h3>
        {view.duties.map((duty) => (
          <article className="drawer-card" key={duty.dutyId}>
            <p>{duty.label}</p>
          </article>
        ))}
      </section>
      {view.completed && <p className="completion-note">本幕已结算，亲历已经收入志册。</p>}
    </div>
  );
}

function PeopleJournal({ view }: BookDrawerContentProps) {
  if (view === null) return <p className="empty-state">人物见过你之后，可信证据会留在这里。</p>;
  return (
    <div className="drawer-list">
      {view.relationships.map((relationship) => (
        <article className="drawer-card" key={relationship.characterId}>
          <header>
            <div>
              <h3>{relationship.characterName}</h3>
              <p>{relationship.publicRole}</p>
            </div>
            <strong>{relationship.attitude}</strong>
          </header>
          <p>{relationship.present ? '正在现场' : '不在当前地点'}</p>
          <p>{relationship.baseRelationToPlayer}</p>
          <p>{relationship.manifestedRecognition}</p>
          {relationship.recentEvidence.length === 0 ? (
            <p className="empty-state">还没有新的可见关系依据。</p>
          ) : (
            <ul>
              {relationship.recentEvidence.map((evidence, index) => (
                <li key={`${relationship.characterId}.${index}`}>{evidence.summary}</li>
              ))}
            </ul>
          )}
          {relationship.visibleOpenMatters.length > 0 && (
            <ul>
              {relationship.visibleOpenMatters.map((matter) => (
                <li key={matter}>未决：{matter}</li>
              ))}
            </ul>
          )}
        </article>
      ))}
    </div>
  );
}

function HistoryJournal({ view }: BookDrawerContentProps) {
  if (view === null || view.historyEntries.length === 0) {
    return <p className="empty-state">这里只记录已经发生的历史节点，不提前展示后来之事。</p>;
  }
  return (
    <div className="history-list">
      {view.actRecaps.map((recap, index) => (
        <article className="history-entry" key={recap.actId}>
          <h3>第{index + 1}幕幕记</h3>
          <p>{recap.text ?? `待成文：${recap.facts.map((fact) => fact.text).join('；')}`}</p>
        </article>
      ))}
      {view.historyEntries.map((entry) => (
        <article className="history-entry" key={entry.attractorId}>
          <h3>{entry.title}</h3>
          <p>已经发生，具体经过以连续现场记录为准。</p>
        </article>
      ))}
    </div>
  );
}

export function JournalDrawer({ view }: BookDrawerContentProps) {
  return (
    <div className="journal-drawer">
      <section className="journal-section" aria-labelledby="peopleJournalTitle">
        <h3 id="peopleJournalTitle">人物志</h3>
        <PeopleJournal view={view} />
      </section>
      <section className="journal-section" aria-labelledby="historyJournalTitle">
        <h3 id="historyJournalTitle">亲历与幕记</h3>
        <HistoryJournal view={view} />
      </section>
    </div>
  );
}
