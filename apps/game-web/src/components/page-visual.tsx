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
      <figcaption>{page.media.altText}</figcaption>
    </figure>
  );
}

function ObjectiveMargin({ page }: Pick<FirstSliceRuntimeView, 'page'>) {
  if (page.objective === null) return null;
  return (
    <aside className="objective-margin" aria-label="此页关注">
      <span>此页关注</span>
      <strong>{page.objective.label}</strong>
    </aside>
  );
}

function CharacterStage({
  page,
  onOpenCharacter,
}: Pick<FirstSliceRuntimeView, 'page'> & { readonly onOpenCharacter: () => void }) {
  if (page.character === null) return null;
  return (
    <button
      className="character-stage"
      type="button"
      aria-label={`查看${page.character.displayName}的人物志`}
      onClick={onOpenCharacter}
    >
      <span className="character-stage__portrait" aria-hidden="true">
        <span>{page.character.displayName.slice(0, 1)}</span>
      </span>
      <span className="character-stage__identity">
        <small>眼前人物</small>
        <strong>{page.character.displayName}</strong>
        <span>{page.character.surfaceIdentity}</span>
      </span>
      <span className="character-stage__presence">{page.character.presenceText}</span>
      <span className="character-stage__reaction">{page.character.observableReaction}</span>
      <span className="character-stage__open">查看人物志</span>
    </button>
  );
}

export function PageVisual({
  view,
  onOpenCharacter,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onOpenCharacter: () => void;
}) {
  const dialogue = view.page.character !== null;
  return (
    <section className={`left-page page-visual page-visual--${view.page.template}`}>
      {dialogue ? (
        <CharacterStage page={view.page} onOpenCharacter={onOpenCharacter} />
      ) : (
        <>
          <MediaSlot page={view.page} />
          {view.page.template === 'opening' && <ObjectiveMargin page={view.page} />}
        </>
      )}
    </section>
  );
}
