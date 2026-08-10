export const noCharacter = null;

export function media(aspectRatio: 'wide-10-3' | 'portrait-2-3' | 'inset-16-9', altText: string) {
  return { assetId: null, aspectRatio, altText };
}

export function objective(label: string, summary: string) {
  return { label, summary };
}

export function idle(
  delayMs: number,
  candidateId: string | null,
  fallbackText: string,
  observableReaction: string,
) {
  return { delayMs, candidateId, fallbackText, observableReaction };
}

export function interactionWindow(
  id: string,
  modes: readonly ('observe' | 'ask' | 'speak' | 'act' | 'continue')[],
  speakers: readonly string[],
  candidates: readonly string[],
  participation: 'optional' | 'required',
  freeText = false,
  maxAiResponses = 0,
  suggestedCandidates: readonly string[] = candidates.slice(0, 4),
  idleReaction: ReturnType<typeof idle> | null = null,
  fallbackCandidateId: string | null = freeText ? (candidates.at(-1) ?? null) : null,
) {
  return {
    windowId: id,
    modes,
    audibleSpeakerIds: speakers,
    candidateIds: candidates,
    fallbackCandidateId,
    suggestedCandidateIds: suggestedCandidates,
    participation,
    resume: 'stay' as const,
    maxAiResponses,
    freeText,
    idle: idleReaction,
  };
}
