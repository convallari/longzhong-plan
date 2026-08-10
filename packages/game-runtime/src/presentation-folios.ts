import {
  FIRST_VERTICAL_SLICE_CONTENT,
  type ContentPresentationPhase,
} from '@longzhong/chapter-content';

export function physicalFolioStart(phase: ContentPresentationPhase): number {
  let folio = 2;
  for (const candidate of FIRST_VERTICAL_SLICE_CONTENT.presentation.phases) {
    if (
      candidate !== FIRST_VERTICAL_SLICE_CONTENT.presentation.phases[0] &&
      candidate.page.transition === 'turn'
    ) {
      folio += 2;
    }
    if (candidate.phaseId === phase.phaseId) return folio;
  }
  throw new Error(`No physical folio is declared for ${phase.phaseId}`);
}
