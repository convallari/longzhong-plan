import {
  AI_DIALOGUE_CONTRACT_VERSION,
  assertAiInteractionCandidateAllowed,
  parseAiDialogueRequest,
  parseAiInteractionCandidateResponse,
  stableId,
  type AiDialogueRequest,
  type AiInteractionCandidateRequest,
} from '@longzhong/contracts';

import type { FirstSliceAiExpression, FirstSliceRuntimeOption } from './types';

export function matchFirstSliceInteractionCandidate(
  request: AiInteractionCandidateRequest,
  responseInput: unknown,
  options: readonly FirstSliceRuntimeOption[],
): FirstSliceRuntimeOption | null {
  const response = assertAiInteractionCandidateAllowed(
    request,
    parseAiInteractionCandidateResponse(responseInput),
  );
  if (response.candidateId === null || response.confidence === 'low') {
    return options.find((candidate) => candidate.fallback) ?? null;
  }
  const option = options.find((candidate) => candidate.candidateId === response.candidateId);
  if (option === undefined) {
    throw new TypeError('AI interaction candidate is no longer available on the current page');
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
    turnKind: expression.turnKind,
    candidateId: expression.candidateId,
    visibleFacts: expression.visibleFacts,
    speakerContext: expression.speakerContext,
    ...(playerText === undefined ? {} : { playerText }),
    maxCharacters: expression.maxCharacters,
  });
}
