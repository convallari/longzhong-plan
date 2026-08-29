import { useState } from 'react';
import type {
  Act3WorldRuntimeView,
  CampaignWorldJournalEntryView,
  CampaignWorldPortraitView,
  CampaignWorldRelationshipView,
} from '@longzhong/game-runtime';

import { GrowthEvidenceLedgerEntry } from './growth-feedback';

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
          <details className="original-text-entry__transcript">
            <summary>展开本回原文 · {entry.paragraphs.length} 段</summary>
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
          </details>
        </article>
      ))}
    </div>
  );
}

function GrowthRecordSection({ view }: { readonly view: Act3WorldRuntimeView }) {
  const recentGrowth = [...view.recentMetricEvidence].slice(-4).reverse();
  return (
    <section className="goal-section" aria-labelledby="metricRecordTitle">
      <h3 id="metricRecordTitle">四项记录</h3>
      <div className="drawer-metrics">
        {view.metrics.map((metric) => (
          <article
            className="drawer-card growth-metric-card"
            data-metric={metric.metricId}
            key={metric.metricId}
          >
            <span>{metric.label}</span>
            <strong>{metric.value}</strong>
          </article>
        ))}
      </div>
      {recentGrowth.length === 0 ? (
        <p className="growth-ledger-empty">真实行动留下证据后，这里会出现第一枚亲历印记。</p>
      ) : (
        <div className="growth-ledger" aria-label="最近四项记录变化">
          {recentGrowth.map((evidence, index) => (
            <GrowthEvidenceLedgerEntry
              key={evidence.evidenceId}
              evidence={evidence}
              newest={index === 0}
            />
          ))}
        </div>
      )}
    </section>
  );
}

export function GoalDrawer({ view }: BookDrawerContentProps) {
  if (view === null) return <p className="empty-state">进入现场后，这里会显示眼下目标与职责。</p>;
  const openMatters = view.relationships.flatMap((relationship) =>
    relationship.visibleOpenMatters.map((matter) => ({
      key: `${relationship.characterId}.${matter}`,
      characterName: relationship.characterName,
      matter,
    })),
  );
  return (
    <div className="goal-drawer">
      <article className="drawer-card drawer-card--current">
        <p className="eyebrow">当前所在</p>
        <h3>
          {view.act.label} · {view.act.title}
        </h3>
        <p>{view.location.description}</p>
      </article>
      <section className="goal-section" aria-labelledby="currentDutyTitle">
        <h3 id="currentDutyTitle">当前职责与反馈</h3>
        <div className="drawer-list">
          {view.duties.map((duty) => (
            <article className="drawer-card" key={duty.dutyId}>
              <p className="eyebrow">仍在履行</p>
              <strong>{duty.label}</strong>
            </article>
          ))}
          {view.action.latestFeedback !== null && (
            <article className="drawer-card goal-feedback">
              <p className="eyebrow">最近结果</p>
              <p>{view.action.latestFeedback}</p>
            </article>
          )}
          {openMatters.length > 0 && (
            <article className="drawer-card goal-open-matters">
              <p className="eyebrow">公开未决</p>
              <ul>
                {openMatters.map((item) => (
                  <li key={item.key}>
                    <strong>{item.characterName}</strong>：{item.matter}
                  </li>
                ))}
              </ul>
            </article>
          )}
        </div>
      </section>
      <GrowthRecordSection view={view} />
      <section className="goal-section" aria-labelledby="experienceHistoryTitle">
        <h3 id="experienceHistoryTitle">亲历与幕记</h3>
        <HistoryJournal view={view} />
      </section>
      {view.completed && <p className="completion-note">本幕已结算，亲历与幕记已经收入目标页。</p>}
    </div>
  );
}

function Portrait({
  portrait,
  name,
  className,
}: {
  readonly portrait: CampaignWorldPortraitView | null;
  readonly name: string;
  readonly className: string;
}) {
  return portrait === null ? (
    <span className={`${className} journal-portrait--empty`} aria-label={`${name}暂无人物立绘`}>
      {name.slice(0, 1)}
    </span>
  ) : (
    <img
      className={className}
      src={portrait.src}
      alt={portrait.alt}
      style={{ objectPosition: portrait.objectPosition }}
      data-asset-id={portrait.assetId}
    />
  );
}

function CharacterJournalCard({
  relationship,
}: {
  readonly relationship: CampaignWorldRelationshipView;
}) {
  return (
    <article className="character-journal-card">
      <figure className="character-journal-card__portrait">
        <Portrait
          portrait={relationship.portrait}
          name={relationship.characterName}
          className="character-journal-card__image"
        />
      </figure>
      <div className="character-journal-card__body">
        <header>
          <div>
            <p className="eyebrow">{relationship.present ? '正在现场' : '已经入志'}</p>
            <h3>{relationship.characterName}</h3>
            <p>{relationship.publicRole}</p>
          </div>
          <strong className="relationship-attitude">{relationship.attitude}</strong>
        </header>
        <p>{relationship.baseRelationToPlayer}</p>
        <blockquote>{relationship.manifestedRecognition}</blockquote>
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
          <div className="character-journal-card__matters">
            <strong>尚待回收</strong>
            <ul>
              {relationship.visibleOpenMatters.map((matter) => (
                <li key={matter}>{matter}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

function PeopleJournal({
  view,
  selectedCharacterId,
}: BookDrawerContentProps & { readonly selectedCharacterId: string | null }) {
  if (view === null) return <p className="empty-state">人物见过你之后，可信证据会留在这里。</p>;
  const selectedRelationship =
    view.relationships.find((relationship) => relationship.characterId === selectedCharacterId) ??
    view.relationships[0];
  return selectedRelationship === undefined ? (
    <p className="empty-state">尚无已经进入亲历的人物。</p>
  ) : (
    <CharacterJournalCard relationship={selectedRelationship} />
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

function JournalEntryCard({ entry }: { readonly entry: CampaignWorldJournalEntryView }) {
  const allusion = entry.kind === 'allusion';
  return (
    <article className={`codex-entry-card codex-entry-card--${entry.kind}`}>
      <header>
        <span className="codex-entry-card__seal" aria-hidden="true">
          {allusion ? '典' : '物'}
        </span>
        <div>
          <p className="eyebrow">{entry.category}</p>
          <h3>{entry.title}</h3>
          <p>{entry.summary}</p>
        </div>
      </header>
      {entry.relatedCharacters.length > 0 && (
        <div className="codex-related-characters" aria-label="关涉人物">
          {entry.relatedCharacters.map((character) => (
            <div className="codex-related-character" key={character.characterId}>
              <Portrait
                portrait={character.portrait}
                name={character.characterName}
                className="codex-related-character__portrait"
              />
              <span>{character.characterName}</span>
            </div>
          ))}
        </div>
      )}
      <section>
        <h4>{allusion ? '前因后果' : '形制与用途'}</h4>
        <p>{entry.context}</p>
      </section>
      <section>
        <h4>{allusion ? '入志要义' : '此局所见'}</h4>
        <p>{entry.significance}</p>
      </section>
      {entry.knowledgeBoundary !== null && (
        <p className="codex-knowledge-boundary">知识边界：{entry.knowledgeBoundary}</p>
      )}
      <footer>{entry.sourceLabel}</footer>
    </article>
  );
}

function EntryJournal({
  view,
  kind,
  selectedEntryId,
}: BookDrawerContentProps & {
  readonly kind: CampaignWorldJournalEntryView['kind'];
  readonly selectedEntryId: string | null;
}) {
  if (view === null) return <p className="empty-state">进入亲历后，已经见证的条目会收入这里。</p>;
  const entries = view.journalEntries.filter((entry) => entry.kind === kind);
  if (entries.length === 0) {
    return (
      <p className="empty-state">
        {kind === 'allusion' ? '尚无已经发生的典故入志。' : '尚无已经见到的名物入志。'}
      </p>
    );
  }
  const selectedEntry = entries.find((entry) => entry.entryId === selectedEntryId) ?? entries[0]!;
  return <JournalEntryCard entry={selectedEntry} />;
}

type JournalSection = 'allusions' | 'artifacts' | 'people';

interface JournalIndexItem {
  readonly id: string;
  readonly label: string;
  readonly meta: string;
  readonly presence: 'present' | 'away' | null;
}

const journalTabs: readonly { readonly id: JournalSection; readonly label: string }[] = [
  { id: 'allusions', label: '典故志' },
  { id: 'artifacts', label: '名物志' },
  { id: 'people', label: '人物志' },
];

function journalIndexItems(
  view: Act3WorldRuntimeView | null,
  section: JournalSection,
): readonly JournalIndexItem[] {
  if (view === null) return [];
  if (section === 'people') {
    return view.relationships.map((relationship) => ({
      id: relationship.characterId,
      label: relationship.characterName,
      meta: relationship.publicRole,
      presence: relationship.present ? 'present' : 'away',
    }));
  }
  const kind = section === 'allusions' ? 'allusion' : 'artifact';
  return view.journalEntries
    .filter((entry) => entry.kind === kind)
    .map((entry) => ({
      id: entry.entryId,
      label: entry.title,
      meta: entry.category,
      presence: null,
    }));
}

function journalIndexItemAriaLabel(item: JournalIndexItem): string | undefined {
  if (item.presence === null) return undefined;
  const presenceLabel = item.presence === 'present' ? '正在现场' : '不在现场';
  return `${item.label}，${presenceLabel}，${item.meta}`;
}

function initialJournalSection(view: Act3WorldRuntimeView | null): JournalSection {
  if (view?.journalEntries.some((entry) => entry.kind === 'allusion')) return 'allusions';
  if (view?.journalEntries.some((entry) => entry.kind === 'artifact')) return 'artifacts';
  return 'people';
}

function FreshJournal({ onReturnToBook }: { readonly onReturnToBook: () => void }) {
  return (
    <div className="journal-drawer journal-drawer--empty">
      <article className="journal-empty-state">
        <span className="journal-empty-state__mark" aria-hidden="true">
          待录
        </span>
        <div className="journal-empty-state__copy">
          <h3>第一笔之后，志册才真正展开</h3>
          <p>进入第一幕后，亲眼见过的人物才会入志；亲历中实际见证的典故与名物，也会逐页收录。</p>
        </div>
        <button
          className="primary-button journal-empty-state__action"
          type="button"
          onClick={onReturnToBook}
        >
          合上，去写第一笔
        </button>
      </article>
    </div>
  );
}

function EmptyJournalEntries({
  section,
  label,
}: {
  readonly section: JournalSection;
  readonly label: string;
}) {
  const explanation =
    section === 'people'
      ? '亲眼见过并发生真实互动后，人物才会留在这里。'
      : section === 'allusions'
        ? '亲历中真正发生并被你见证的典故，才会收入这一页。'
        : '亲历中真正见到并了解的名物，才会收入这一页。';
  return (
    <div className="journal-entry-browser journal-entry-browser--empty">
      <div className="journal-entry-empty">
        <span aria-hidden="true">未录</span>
        <h3>{label}尚待入册</h3>
        <p>{explanation}</p>
      </div>
    </div>
  );
}

function JournalEntryBrowser({
  view,
  section,
  items,
  selectedId,
  onSelect,
}: {
  readonly view: Act3WorldRuntimeView;
  readonly section: JournalSection;
  readonly items: readonly JournalIndexItem[];
  readonly selectedId: string | null;
  readonly onSelect: (itemId: string) => void;
}) {
  const label = journalTabs.find((tab) => tab.id === section)!.label;
  if (items.length === 0) return <EmptyJournalEntries section={section} label={label} />;
  return (
    <div className="journal-entry-browser">
      <nav className="journal-entry-index" aria-label={`${label}条目目录`}>
        <p className="journal-entry-index__count">已收录 {items.length} 条</p>
        <ul>
          {items.map((item) => (
            <li key={item.id}>
              <button
                id={`journal-entry-button-${item.id}`}
                className="journal-entry-index__button"
                type="button"
                aria-current={selectedId === item.id ? 'page' : undefined}
                aria-label={journalIndexItemAriaLabel(item)}
                data-presence={item.presence ?? undefined}
                onClick={() => onSelect(item.id)}
              >
                <strong>{item.label}</strong>
                <span>{item.meta}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div
        className="journal-entry-view"
        aria-labelledby={selectedId === null ? undefined : `journal-entry-button-${selectedId}`}
      >
        {section === 'allusions' && (
          <EntryJournal view={view} kind="allusion" selectedEntryId={selectedId} />
        )}
        {section === 'artifacts' && (
          <EntryJournal view={view} kind="artifact" selectedEntryId={selectedId} />
        )}
        {section === 'people' && <PeopleJournal view={view} selectedCharacterId={selectedId} />}
      </div>
    </div>
  );
}

export function JournalDrawer({
  view,
  onReturnToBook,
}: BookDrawerContentProps & { readonly onReturnToBook: () => void }) {
  const [section, setSection] = useState<JournalSection>(() => initialJournalSection(view));
  const [selectedIds, setSelectedIds] = useState<Partial<Record<JournalSection, string>>>({});
  const items = journalIndexItems(view, section);
  const storedSelectedId = selectedIds[section];
  const selectedId = items.some((item) => item.id === storedSelectedId)
    ? (storedSelectedId ?? null)
    : (items[0]?.id ?? null);
  if (view === null) return <FreshJournal onReturnToBook={onReturnToBook} />;
  return (
    <div className="journal-drawer">
      <header className="journal-drawer__intro">
        <p className="eyebrow">随亲历逐页收录</p>
      </header>
      <div className="journal-subtabs" role="tablist" aria-label="志册分类">
        {journalTabs.map((tab) => (
          <button
            id={`journal-tab-${tab.id}`}
            type="button"
            role="tab"
            aria-selected={section === tab.id}
            aria-controls={`journal-panel-${tab.id}`}
            onClick={() => setSection(tab.id)}
            key={tab.id}
          >
            {tab.label}
          </button>
        ))}
      </div>
      <section
        id={`journal-panel-${section}`}
        className="journal-section"
        role="tabpanel"
        aria-labelledby={`journal-tab-${section}`}
      >
        <JournalEntryBrowser
          view={view}
          section={section}
          items={items}
          selectedId={selectedId}
          onSelect={(itemId) => setSelectedIds((current) => ({ ...current, [section]: itemId }))}
        />
      </section>
    </div>
  );
}
