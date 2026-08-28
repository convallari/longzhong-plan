import type { CampaignBookPageView } from '@longzhong/game-runtime';
import type { WorldReadingSide } from './world-reading-flow-policy';

interface BookPageTurnerProps {
  readonly folio: CampaignBookPageView['folio'];
  readonly singlePage: boolean;
  readonly singleSide: WorldReadingSide;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly turning: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

export function BookPageTurner({
  folio,
  singlePage,
  singleSide,
  canPrevious,
  canNext,
  turning,
  onPrevious,
  onNext,
}: BookPageTurnerProps) {
  return (
    <nav className="page-turner" aria-label="全书分页" data-turning={turning || undefined}>
      <button
        className="page-turn page-turn--previous"
        type="button"
        disabled={!canPrevious || turning}
        onClick={onPrevious}
      >
        <span className="page-turn__direction" aria-hidden="true" />
        <span>上一页</span>
      </button>
      {singlePage ? (
        <span
          className="page-folio page-folio--single"
          aria-label={`第 ${singleSide === 'left' ? folio.left : folio.right} 页`}
        >
          {singleSide === 'left' ? folio.left : folio.right}
        </span>
      ) : (
        <>
          <span className="page-folio page-folio--left" aria-label={`左页，第 ${folio.left} 页`}>
            {folio.left}
          </span>
          <span className="page-folio page-folio--right" aria-label={`右页，第 ${folio.right} 页`}>
            {folio.right}
          </span>
        </>
      )}
      <button
        className="page-turn page-turn--next"
        type="button"
        disabled={!canNext || turning}
        onClick={onNext}
      >
        <span>下一页</span>
        <span className="page-turn__direction" aria-hidden="true" />
      </button>
    </nav>
  );
}
