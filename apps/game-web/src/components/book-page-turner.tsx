import type { CampaignBookPageView } from '@longzhong/game-runtime';
import type { WorldReadingSide } from './world-reading-flow-policy';

interface BookPageTurnerProps {
  readonly folio: CampaignBookPageView['folio'];
  readonly singlePage: boolean;
  readonly singleSide: WorldReadingSide;
  readonly canPrevious: boolean;
  readonly canNext: boolean;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

export function BookPageTurner({
  folio,
  singlePage,
  singleSide,
  canPrevious,
  canNext,
  onPrevious,
  onNext,
}: BookPageTurnerProps) {
  return (
    <nav className="page-turner" aria-label="全书分页">
      <button
        className="page-turn page-turn--previous"
        type="button"
        disabled={!canPrevious}
        onClick={onPrevious}
      >
        <span aria-hidden="true">←</span> 上一页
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
        disabled={!canNext}
        onClick={onNext}
      >
        下一页 <span aria-hidden="true">→</span>
      </button>
    </nav>
  );
}
