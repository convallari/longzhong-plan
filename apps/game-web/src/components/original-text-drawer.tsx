import type { Act3WorldRuntimeView } from '@longzhong/game-runtime';
import type { CampaignAudioCue } from '../audio';

interface OriginalTextDrawerProps {
  readonly view: Act3WorldRuntimeView | null;
  readonly onAudioCue: (cue: CampaignAudioCue) => void;
}

export function OriginalTextDrawer({ view, onAudioCue }: OriginalTextDrawerProps) {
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
          <details
            className="original-text-entry__transcript"
            onToggle={(event) =>
              onAudioCue(event.currentTarget.open ? 'uiPaperTab' : 'uiCancelSoft')
            }
          >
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
