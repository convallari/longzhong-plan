import {
  assertExactKeys,
  parseStableId,
  readArray,
  readBoolean,
  readEnum,
  readInteger,
  readObject,
  stableId,
} from '@longzhong/contracts';

import type { ContentInteractionWindow } from './schema';
import {
  CONTENT_INTERACTION_MODES,
  CONTENT_INTERACTION_PARTICIPATION,
  CONTENT_INTERACTION_RESUME,
} from './schema';

function interactionWindowId(value: unknown, context: string) {
  const id = parseStableId<'ContentInteractionWindowId'>(value, context);
  if (!id.startsWith('interaction-window.')) {
    throw new TypeError(`${context} must start with 'interaction-window.'`);
  }
  return id;
}

export function parseContentInteractionWindow(
  value: unknown,
  context: string,
): ContentInteractionWindow {
  const object = readObject(value, context);
  assertExactKeys(
    object,
    [
      'windowId',
      'modes',
      'audibleSpeakerIds',
      'candidateIds',
      'suggestedCandidateIds',
      'participation',
      'resume',
      'maxAiResponses',
      'freeText',
    ],
    context,
  );
  const modes = readArray(object.modes, `${context}.modes`, {
    minLength: 1,
    maxLength: CONTENT_INTERACTION_MODES.length,
  }).map((mode, index) => readEnum(mode, CONTENT_INTERACTION_MODES, `${context}.modes[${index}]`));
  const audibleSpeakerIds = readArray(object.audibleSpeakerIds, `${context}.audibleSpeakerIds`, {
    maxLength: 12,
  }).map((speakerId, index) =>
    parseStableId<'ContentSpeakerId'>(speakerId, `${context}.audibleSpeakerIds[${index}]`),
  );
  const candidateIds = readArray(object.candidateIds, `${context}.candidateIds`, {
    maxLength: 20,
  }).map((candidateId) => stableId.interactionCandidate(candidateId));
  const suggestedCandidateIds = readArray(
    object.suggestedCandidateIds,
    `${context}.suggestedCandidateIds`,
    { maxLength: 4 },
  ).map((candidateId) => stableId.interactionCandidate(candidateId));
  if (new Set(modes).size !== modes.length) {
    throw new TypeError(`${context}.modes must not contain duplicates`);
  }
  if (new Set(audibleSpeakerIds).size !== audibleSpeakerIds.length) {
    throw new TypeError(`${context}.audibleSpeakerIds must not contain duplicates`);
  }
  if (new Set(candidateIds).size !== candidateIds.length) {
    throw new TypeError(`${context}.candidateIds must not contain duplicates`);
  }
  if (
    new Set(suggestedCandidateIds).size !== suggestedCandidateIds.length ||
    suggestedCandidateIds.some((candidateId) => !candidateIds.includes(candidateId))
  ) {
    throw new TypeError(`${context}.suggestedCandidateIds must be a unique subset of candidateIds`);
  }
  const freeText = readBoolean(object.freeText, `${context}.freeText`);
  if (freeText && audibleSpeakerIds.length === 0) {
    throw new TypeError(`${context}.freeText requires at least one audible speaker`);
  }
  return {
    windowId: interactionWindowId(object.windowId, `${context}.windowId`),
    modes,
    audibleSpeakerIds,
    candidateIds,
    suggestedCandidateIds,
    participation: readEnum(
      object.participation,
      CONTENT_INTERACTION_PARTICIPATION,
      `${context}.participation`,
    ),
    resume: readEnum(object.resume, CONTENT_INTERACTION_RESUME, `${context}.resume`),
    maxAiResponses: readInteger(object.maxAiResponses, `${context}.maxAiResponses`, {
      min: 0,
      max: 4,
    }),
    freeText,
  };
}
