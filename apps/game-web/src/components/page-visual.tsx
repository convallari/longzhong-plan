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

function CharacterStage({
  page,
  onOpenCharacter,
  transientReaction,
}: Pick<FirstSliceRuntimeView, 'page'> & {
  readonly onOpenCharacter: () => void;
  readonly transientReaction: string | null;
}) {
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
      <span
        className={`character-stage__reaction${transientReaction === null ? '' : ' character-stage__reaction--live'}`}
      >
        {transientReaction ?? page.character.observableReaction}
      </span>
      <span className="character-stage__open">查看人物志</span>
    </button>
  );
}

export function PageVisual({
  view,
  onOpenCharacter,
  transientReaction,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onOpenCharacter: () => void;
  readonly transientReaction: string | null;
}) {
  const dialogue = view.page.character !== null;
  return (
    <section className={`left-page page-visual page-visual--${view.page.template}`}>
      {dialogue ? (
        <CharacterStage
          page={view.page}
          onOpenCharacter={onOpenCharacter}
          transientReaction={transientReaction}
        />
      ) : (
        <>
          <MediaSlot page={view.page} />
        </>
      )}
    </section>
  );
}
