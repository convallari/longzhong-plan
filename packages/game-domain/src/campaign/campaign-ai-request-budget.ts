import type { AiWorldEvolutionRequest } from '@longzhong/contracts';

// The local gateway rejects bodies above 32,768 bytes before parsing. Keeping a small
// margin makes the request budget explicit without weakening that transport guard.
export const CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES = 32_000;

function serializedUtf8Bytes(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).byteLength;
}

function protectedVisibleEventIds(request: AiWorldEvolutionRequest): ReadonlySet<string> {
  const latestActorEventId = [...request.visibleEvents]
    .reverse()
    .find((event) => event.actorId === request.actor.characterId)?.eventId;
  const latestPlayerEventId = [...request.visibleEvents]
    .reverse()
    .find((event) => event.actorId === 'player')?.eventId;
  return new Set(
    [
      request.visibleEvents.at(-1)?.eventId,
      latestActorEventId,
      latestPlayerEventId,
      request.replyToEvent?.eventId,
      request.interaction?.rootEventId,
    ].filter((eventId): eventId is string => eventId !== undefined),
  );
}

export function fitCampaignWorldRequestToBodyBudget(
  request: AiWorldEvolutionRequest,
): AiWorldEvolutionRequest {
  if (serializedUtf8Bytes(request) <= CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES) return request;

  const visibleEvents = [...request.visibleEvents];
  const protectedIds = protectedVisibleEventIds(request);
  while (visibleEvents.length > 0) {
    const removableIndex = visibleEvents.findIndex((event) => !protectedIds.has(event.eventId));
    if (removableIndex < 0) break;
    visibleEvents.splice(removableIndex, 1);
    const candidate = { ...request, visibleEvents };
    if (serializedUtf8Bytes(candidate) <= CAMPAIGN_WORLD_REQUEST_BODY_BUDGET_BYTES) {
      return candidate;
    }
  }

  throw new RangeError(
    'Campaign AI request exceeds its body budget after removable event history is exhausted',
  );
}
