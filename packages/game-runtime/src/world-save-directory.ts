import type { WorldSaveEnvelope, WorldSavePort } from '@longzhong/contracts';
import { ACT3_WORLD_CONTENT_VERSION } from '@longzhong/game-domain';

import type { Act3WorldSaveSlotSummary } from './world-types';

const UPGRADEABLE_CONTENT_VERSIONS = new Set([
  'world-live-ai-001',
  'world-live-ai-002',
  'world-live-ai-003',
  'world-live-ai-004',
  'world-live-ai-005',
]);

function readableSummary(envelope: WorldSaveEnvelope): Act3WorldSaveSlotSummary {
  return {
    slotId: envelope.slotId,
    updatedAtMs: envelope.updatedAtMs,
    sceneId: envelope.state.sceneId,
    compatible:
      envelope.contentVersion === ACT3_WORLD_CONTENT_VERSION ||
      UPGRADEABLE_CONTENT_VERSIONS.has(envelope.contentVersion),
    readable: true,
    paused: envelope.state.paused,
    completed: envelope.state.facts['fact.act3.third-visit-decided'] === true,
  };
}

function unreadableSummary(slotId: Act3WorldSaveSlotSummary['slotId']): Act3WorldSaveSlotSummary {
  return {
    slotId,
    updatedAtMs: null,
    sceneId: null,
    compatible: false,
    readable: false,
    paused: true,
    completed: false,
  };
}

export async function listAct3WorldSaveSlots(
  savePort: WorldSavePort,
): Promise<readonly Act3WorldSaveSlotSummary[]> {
  const slotIds = await savePort.listSlots();
  const summaries = await Promise.all(
    slotIds.map(async (slotId): Promise<Act3WorldSaveSlotSummary | null> => {
      try {
        const envelope = await savePort.read(slotId);
        return envelope === null ? null : readableSummary(envelope);
      } catch {
        return unreadableSummary(slotId);
      }
    }),
  );
  return summaries
    .filter((summary): summary is Act3WorldSaveSlotSummary => summary !== null)
    .sort((left, right) => (right.updatedAtMs ?? -1) - (left.updatedAtMs ?? -1));
}
