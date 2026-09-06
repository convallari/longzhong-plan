interface FreshJournalProps {
  readonly onReturnToBook: () => void;
}

export function FreshJournal({ onReturnToBook }: FreshJournalProps) {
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
