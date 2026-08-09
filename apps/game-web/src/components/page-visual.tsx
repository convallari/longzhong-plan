import type { FirstSliceRuntimeView } from '@longzhong/game-runtime';

function MediaSlot({ page }: Pick<FirstSliceRuntimeView, 'page'>) {
  if (page.media === null) return null;
  const ratioClass = `media-slot--${page.media.aspectRatio}`;
  return (
    <figure
      className={`media-slot ${ratioClass} media-slot--${page.media.status}`}
      aria-label={page.media.altText}
    >
      <div className="media-slot__wash" aria-hidden="true">
        <span>隆</span>
        <span>中</span>
      </div>
      <figcaption>
        <span className="eyebrow">插图位置</span>
        <span>{page.media.altText}</span>
      </figcaption>
    </figure>
  );
}

function ObjectiveCard({
  page,
  compact = false,
}: Pick<FirstSliceRuntimeView, 'page'> & { readonly compact?: boolean }) {
  if (page.objective === null) return null;
  return (
    <section className="objective-card" aria-labelledby="currentObjective">
      <p className="eyebrow">此刻目标</p>
      <h2 id="currentObjective">{page.objective.label}</h2>
      {!compact && <p>{page.objective.summary}</p>}
    </section>
  );
}

function CharacterCard({ page }: Pick<FirstSliceRuntimeView, 'page'>) {
  if (page.character === null) return null;
  const showInlineObjective = page.template === 'dialogue' && page.objective !== null;
  return (
    <article className="character-card" aria-labelledby="currentCharacter">
      <header>
        <div className="character-seal" aria-hidden="true">
          {page.character.displayName.slice(0, 1)}
        </div>
        <div>
          <p className="eyebrow">眼前人物</p>
          <h2 id="currentCharacter">{page.character.displayName}</h2>
          <p className="character-identity">{page.character.surfaceIdentity}</p>
        </div>
      </header>
      <div className="character-summary-grid">
        <section className="relationship-note">
          <p className="eyebrow">关系表现</p>
          <p>{page.character.relationshipText}</p>
        </section>
        {showInlineObjective && <ObjectiveCard page={page} compact />}
      </div>
      <dl className="character-fact-table">
        {page.character.knownItems.length > 0 && (
          <div>
            <dt id="knownFactsTitle">你已知</dt>
            <dd aria-labelledby="knownFactsTitle">
              <ul>
                {page.character.knownItems.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </dd>
          </div>
        )}
        {page.character.knowledgeBoundary !== null && (
          <div>
            <dt>知识边界</dt>
            <dd>{page.character.knowledgeBoundary}</dd>
          </div>
        )}
      </dl>
    </article>
  );
}

export function PageVisual({ view }: { readonly view: FirstSliceRuntimeView }) {
  const showCharacter = view.page.character !== null;
  return (
    <section className={`left-page page-visual page-visual--${view.page.template}`}>
      <MediaSlot page={view.page} />
      <div className="page-visual__cards">
        {showCharacter ? <CharacterCard page={view.page} /> : <ObjectiveCard page={view.page} />}
        {showCharacter && view.page.template !== 'dialogue' && <ObjectiveCard page={view.page} />}
      </div>
      <p className="autosave-note">有效行动会先写入本地自动存档，再更新这一册页。</p>
    </section>
  );
}
