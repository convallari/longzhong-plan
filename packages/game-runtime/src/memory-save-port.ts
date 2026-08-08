import {
  migrateSaveEnvelope,
  parseSaveEnvelope,
  stableId,
  type SaveEnvelope,
  type SavePort,
  type SaveSlotId,
} from '@longzhong/contracts';

function cloneSave(value: unknown): SaveEnvelope {
  return migrateSaveEnvelope(JSON.parse(JSON.stringify(value)));
}

export class MemorySavePort implements SavePort {
  private readonly saves = new Map<string, string>();

  async listSlots(): Promise<readonly SaveSlotId[]> {
    return [...this.saves.keys()].sort().map(stableId.saveSlot);
  }

  async read(slotId: SaveSlotId): Promise<SaveEnvelope | null> {
    const serialized = this.saves.get(slotId);
    return serialized === undefined ? null : cloneSave(JSON.parse(serialized));
  }

  async write(save: SaveEnvelope): Promise<void> {
    const parsed = parseSaveEnvelope(save);
    this.saves.set(parsed.slotId, JSON.stringify(parsed));
  }

  async delete(slotId: SaveSlotId): Promise<void> {
    this.saves.delete(slotId);
  }
}
