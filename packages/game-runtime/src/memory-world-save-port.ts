import {
  parseWorldSaveEnvelope,
  parseOrMigrateWorldSaveEnvelope,
  stableId,
  type SaveSlotId,
  type WorldSaveEnvelope,
  type WorldSavePort,
} from '@longzhong/contracts';

export class MemoryWorldSavePort implements WorldSavePort {
  private readonly saves = new Map<SaveSlotId, WorldSaveEnvelope>();

  async listSlots(): Promise<readonly SaveSlotId[]> {
    return [...this.saves.keys()].sort();
  }

  async read(slotIdInput: SaveSlotId): Promise<WorldSaveEnvelope | null> {
    const slotId = stableId.saveSlot(slotIdInput);
    const value = this.saves.get(slotId);
    return value === undefined
      ? null
      : parseOrMigrateWorldSaveEnvelope(JSON.parse(JSON.stringify(value)));
  }

  async write(save: WorldSaveEnvelope): Promise<void> {
    const parsed = parseWorldSaveEnvelope(save);
    this.saves.set(parsed.slotId, parseWorldSaveEnvelope(JSON.parse(JSON.stringify(parsed))));
  }

  async delete(slotIdInput: SaveSlotId): Promise<void> {
    this.saves.delete(stableId.saveSlot(slotIdInput));
  }
}
