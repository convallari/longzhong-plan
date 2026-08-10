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

function contextualObservation(view: FirstSliceRuntimeView): {
  readonly text: string;
  readonly sourceLineId: string | null;
} | null {
  if (view.page.character !== null) {
    return { text: view.page.character.presenceText, sourceLineId: null };
  }
  const narration = view.lines.find(
    (line) => line.speakerName === null && line.kind === 'narration',
  );
  return narration === undefined ? null : { text: narration.text, sourceLineId: narration.lineId };
}

export function pageObservation(view: FirstSliceRuntimeView): {
  readonly text: string;
  readonly sourceLineId: string | null;
} | null {
  return view.page.media === null ? contextualObservation(view) : null;
}

export function sidebarObservation(view: FirstSliceRuntimeView): {
  readonly text: string;
  readonly sourceLineId: string | null;
} | null {
  return contextualObservation(view);
}

function SceneAnchor({
  view,
  onOpenCharacter,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onOpenCharacter: () => void;
}) {
  const character = view.page.character;
  const observation = pageObservation(view);
  const directConversation = character !== null && view.interaction.freeText !== null;
  if (observation === null) return null;
  return (
    <section className="scene-anchor" aria-label="此刻所见">
      <div className="scene-anchor__copy">
        <p className="eyebrow">此刻所见</p>
        <p className="scene-anchor__atmosphere">{observation.text}</p>
      </div>
      {directConversation && (
        <div className="scene-character-link">
          <span>正在与你说话</span>
          <strong>{character.displayName}</strong>
          <button type="button" onClick={onOpenCharacter}>
            查看已知关系
          </button>
        </div>
      )}
    </section>
  );
}

export function PageVisual({
  view,
  onOpenCharacter,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onOpenCharacter: () => void;
}) {
  return (
    <div className={`page-visual page-visual--${view.page.template}`}>
      {view.page.media === null ? (
        <SceneAnchor view={view} onOpenCharacter={onOpenCharacter} />
      ) : (
        <MediaSlot page={view.page} />
      )}
    </div>
  );
}
