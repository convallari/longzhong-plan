import { useRef } from 'react';
import { createPortal } from 'react-dom';
import type { Act3WorldRuntimeView } from '@longzhong/game-runtime';

import { campaignMiniGameResultCopy } from './campaign-minigame-result-copy';

export function CampaignMiniGameEntry({
  miniGame,
  enabled,
  busy,
  onPlay,
}: {
  readonly miniGame: NonNullable<Act3WorldRuntimeView['miniGame']>;
  readonly enabled: boolean;
  readonly busy: boolean;
  readonly onPlay: (container: HTMLElement) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const canPlay =
    enabled && !busy && (miniGame.status === 'available' || miniGame.status === 'technical_failed');
  return (
    <section className="campaign-minigame-entry" aria-labelledby="campaignMinigameHeading">
      <div className="campaign-minigame-entry__copy">
        <p className="eyebrow">局部战局</p>
        <h2 id="campaignMinigameHeading">{miniGame.title}</h2>
        <p>{miniGame.description}</p>
      </div>
      {miniGame.status === 'consumed' && miniGame.result !== null ? (
        <p className="campaign-minigame-entry__result" role="status">
          {campaignMiniGameResultCopy(miniGame.result)}
        </p>
      ) : miniGame.status === 'issued' ? (
        <p className="campaign-minigame-entry__result" role="status">
          上一局尚未完成；刷新后不会替你补造结果。
        </p>
      ) : (
        <>
          {!enabled && <p className="campaign-minigame-entry__hint">此局部战局模块尚未配置。</p>}
          {miniGame.status === 'technical_failed' && enabled && (
            <p className="campaign-minigame-entry__hint">上次没有完成，主线没有受到影响。</p>
          )}
          <button
            className="secondary-button campaign-minigame-entry__button"
            type="button"
            disabled={!canPlay}
            onClick={() => {
              if (container.current !== null) onPlay(container.current);
            }}
          >
            {miniGame.status === 'technical_failed' ? '重试小游戏' : '开始小游戏'}
          </button>
        </>
      )}
      {createPortal(
        <div ref={container} className="campaign-minigame-entry__host" aria-live="polite" />,
        document.body,
      )}
    </section>
  );
}
