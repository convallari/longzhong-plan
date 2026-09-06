import type { WorldEvent } from './world';
import { validateCampaignActionReferences } from './campaign-action-state';
import { validateCampaignMiniGameReferences } from './world-campaign-minigame';
import type { WorldCampaignState } from './world-campaign';

export function validateWorldCampaignReferences(
  campaign: WorldCampaignState,
  events: readonly WorldEvent[],
  factIds: ReadonlySet<string>,
): void {
  const byEvent = new Map(events.map((event) => [event.eventId, event]));
  if (campaign.pendingPlayerResponse !== null) {
    const pending = campaign.pendingPlayerResponse;
    const event = byEvent.get(pending.sourceEventId);
    if (
      event === undefined ||
      event.actorId !== pending.requestedByCharacterId ||
      !event.beats.some(
        (beat) => beat.kind === 'dialogue' && beat.addressedCharacterIds.includes('player'),
      )
    ) {
      throw new TypeError('WorldState pending player response does not match its source event');
    }
  }
  for (const evidence of campaign.metricEvidence) {
    const event = byEvent.get(evidence.sourceEventId);
    if (event === undefined) {
      throw new TypeError('WorldState campaign metric evidence references an unknown event');
    }
    if (event.visibility === 'reader_interlude') {
      throw new TypeError(
        'WorldState campaign metric evidence cannot come from a reader interlude',
      );
    }
  }
  for (const knowledge of campaign.playerKnowledge) {
    if (!factIds.has(knowledge.factId)) {
      throw new TypeError('WorldState player knowledge references an unknown fact');
    }
    if (knowledge.sourceEventId === null) continue;
    const event = byEvent.get(knowledge.sourceEventId);
    if (event === undefined)
      throw new TypeError('WorldState player knowledge references an unknown event');
    if (event.visibility === 'reader_interlude') {
      throw new TypeError('WorldState player knowledge cannot be sourced from a reader interlude');
    }
  }
  validateCampaignMiniGameReferences(campaign, events);
  validateCampaignActionReferences(
    campaign.actionEvidence,
    campaign.actionResolutions,
    events,
    new Set(campaign.metricEvidence.map((entry) => entry.evidenceId)),
  );
}
