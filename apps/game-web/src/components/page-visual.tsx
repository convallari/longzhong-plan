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

function ObjectiveCard({ page }: Pick<FirstSliceRuntimeView, 'page'>) {
  if (page.objective === null) return null;
  return (
    <section className="objective-card" aria-labelledby="currentObjective">
      <p className="eyebrow">此刻目标</p>
      <h2 id="currentObjective">{page.objective.label}</h2>
      <p>{page.objective.summary}</p>
    </section>
  );
}

function CharacterCard({ page }: Pick<FirstSliceRuntimeView, 'page'>) {
  if (page.character === null) return null;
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
      <p className="relationship-note">{page.character.relationshipText}</p>
      {page.character.knownItems.length > 0 && (
        <section className="known-facts" aria-labelledby="knownFactsTitle">
          <h3 id="knownFactsTitle">你已知道</h3>
          <ul>
            {page.character.knownItems.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
      {page.character.knowledgeBoundary !== null && (
        <p className="knowledge-boundary">{page.character.knowledgeBoundary}</p>
      )}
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
        {showCharacter && <ObjectiveCard page={view.page} />}
      </div>
      <p className="autosave-note">有效行动会先写入本地自动存档，再更新这一册页。</p>
    </section>
  );
}
