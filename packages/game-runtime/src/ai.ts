import {
  AI_DIALOGUE_CONTRACT_VERSION,
  assertAiIntentCandidateAllowed,
  parseAiDialogueRequest,
  parseAiIntentCandidateResponse,
  stableId,
  type AiDialogueRequest,
  type AiIntentCandidateRequest,
} from '@longzhong/contracts';

import type {
  FirstSliceAiExpression,
  FirstSliceRuntimeOption,
  FirstSliceRuntimeView,
} from './types';

export function matchFirstSliceIntentCandidate(
  request: AiIntentCandidateRequest,
  responseInput: unknown,
  view: FirstSliceRuntimeView,
): FirstSliceRuntimeOption | null {
  const response = assertAiIntentCandidateAllowed(
    request,
    parseAiIntentCandidateResponse(responseInput),
  );
  if (response.candidateIntentId === null || response.confidence === 'low') return null;
  const option = view.options.find(
    (candidate) =>
      candidate.kind === 'intent' && candidate.selectionId === response.candidateIntentId,
  );
  if (option === undefined) {
    throw new TypeError('AI intent candidate is no longer available in the current view');
  }
  return option;
}

export function buildFirstSliceDialogueRequest(
  expression: FirstSliceAiExpression,
  requestIdInput: unknown,
  playerText?: string,
): AiDialogueRequest {
  return parseAiDialogueRequest({
    contractVersion: AI_DIALOGUE_CONTRACT_VERSION,
    requestId: stableId.request(requestIdInput),
    chapterId: expression.chapterId,
    actId: expression.actId,
    sceneId: expression.sceneId,
    speakerId: expression.speakerId,
    intentId: expression.intentId,
    visibleFacts: expression.visibleFacts,
    ...(playerText === undefined ? {} : { playerText }),
    maxCharacters: expression.maxCharacters,
  });
}
