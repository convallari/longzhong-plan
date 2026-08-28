import type { AiWorldEvolutionRequest, AiWorldPublicBeat } from '@longzhong/contracts';

function normalizeProviderSupportingActorUpdate(item: unknown): unknown {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return item;
  const update = item as Record<string, unknown>;
  return {
    actorId: update.actorId,
    interactionObligationResolution: update.interactionObligationResolution,
    evidence: update.evidence,
    beliefUpdates: update.beliefUpdates,
    knowledgeUpdates: update.knowledgeUpdates,
    intentionUpdates: update.intentionUpdates,
    commitmentUpdates: update.commitmentUpdates,
    matterUpdates: update.matterUpdates,
    relationshipAttitudeUpdate: update.relationshipAttitudeUpdate,
    emotionalState: update.emotionalState,
  };
}

function supportingDialogueSpeakerIds(
  request: AiWorldEvolutionRequest,
  beats: readonly AiWorldPublicBeat[],
): readonly string[] {
  return [
    ...new Set(
      beats.flatMap((beat) =>
        beat.kind === 'dialogue' && beat.speakerId !== request.actor.characterId
          ? [beat.speakerId]
          : [],
      ),
    ),
  ];
}

function itemActorId(item: unknown): string | null {
  if (typeof item !== 'object' || item === null || Array.isArray(item)) return null;
  const actorId = (item as Record<string, unknown>).actorId;
  return typeof actorId === 'string' ? actorId : null;
}

export function normalizeProviderSupportingActorUpdates(
  request: AiWorldEvolutionRequest,
  beats: readonly AiWorldPublicBeat[],
  value: unknown,
): unknown {
  if (!Array.isArray(value)) return value;
  const normalized = value.map(normalizeProviderSupportingActorUpdate);
  const supportingSpeakerIds = supportingDialogueSpeakerIds(request, beats);
  const speakerIds = new Set(supportingSpeakerIds);
  const aligned = normalized.filter((item) => {
    const actorId = itemActorId(item);
    if (actorId === request.actor.characterId) return false;
    if (actorId === null || speakerIds.has(actorId)) return true;
    const approvedSilentActor = (request.supportingActors ?? []).some(
      (candidate) => candidate.actor.characterId === actorId,
    );
    return !approvedSilentActor;
  });
  const updatedActorIds = new Set(aligned.flatMap((item) => itemActorId(item) ?? []));
  for (const speakerId of supportingSpeakerIds) {
    const supporting = (request.supportingActors ?? []).find(
      (candidate) => candidate.actor.characterId === speakerId,
    );
    if (
      supporting === undefined ||
      supporting.interaction?.obligationId != null ||
      updatedActorIds.has(speakerId)
    ) {
      continue;
    }
    aligned.push({
      actorId: speakerId,
      interactionObligationResolution: null,
      evidence: [],
      beliefUpdates: [],
      knowledgeUpdates: [],
      intentionUpdates: [],
      commitmentUpdates: [],
      matterUpdates: [],
      relationshipAttitudeUpdate: null,
      emotionalState: supporting.actor.emotionalState,
    });
  }
  return aligned;
}
