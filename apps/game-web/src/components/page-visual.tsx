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

function SceneAnchor({
  view,
  onOpenCharacter,
}: {
  readonly view: FirstSliceRuntimeView;
  readonly onOpenCharacter: () => void;
}) {
  const character = view.page.character;
  const directConversation = character !== null && view.interaction.freeText !== null;
  const atmosphere = directConversation
    ? character.presenceText
    : '风声、脚步与人物的位置仍在这一刻延续。';
  return (
    <div className="scene-anchor">
      <div className="scene-anchor__field" aria-hidden="true">
        <span className="scene-anchor__sun" />
        <span className="scene-anchor__ridge scene-anchor__ridge--far" />
        <span className="scene-anchor__ridge scene-anchor__ridge--near" />
      </div>
      <div className="scene-anchor__copy">
        <p className="eyebrow">此刻所在</p>
        <h2>{view.sceneTitle}</h2>
        <p className="scene-anchor__atmosphere">{atmosphere}</p>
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
    </div>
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
    <section className={`left-page page-visual page-visual--${view.page.template}`}>
      {view.page.media === null ? (
        <SceneAnchor view={view} onOpenCharacter={onOpenCharacter} />
      ) : (
        <MediaSlot page={view.page} />
      )}
    </section>
  );
}
