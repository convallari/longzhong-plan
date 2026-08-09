import {
  assertExactKeys,
  parseStableId,
  readInteger,
  readObject,
  stableId,
} from '@longzhong/contracts';

import type { FirstSlicePresentationCursor, PresentationCursorPort } from './types';
import { PRESENTATION_CURSOR_SCHEMA_VERSION } from './types';

export function parseFirstSlicePresentationCursor(value: unknown): FirstSlicePresentationCursor {
  const context = 'FirstSlicePresentationCursor';
  const object = readObject(value, context);
  assertExactKeys(
    object,
    ['schemaVersion', 'slotId', 'contentVersion', 'sceneId', 'spreadId'],
    context,
  );
  const version = readInteger(object.schemaVersion, `${context}.schemaVersion`);
  if (version !== PRESENTATION_CURSOR_SCHEMA_VERSION) {
    throw new RangeError(`Unsupported presentation cursor version: ${version}`);
  }
  const spreadId = parseStableId<'ContentSpreadId'>(object.spreadId, `${context}.spreadId`);
  if (!spreadId.startsWith('spread.')) {
    throw new TypeError(`${context}.spreadId must start with 'spread.'`);
  }
  return {
    schemaVersion: PRESENTATION_CURSOR_SCHEMA_VERSION,
    slotId: stableId.saveSlot(object.slotId),
    contentVersion: parseStableId(object.contentVersion, `${context}.contentVersion`),
    sceneId: stableId.scene(object.sceneId),
    spreadId,
  };
}

export class MemoryPresentationCursorPort implements PresentationCursorPort {
  private readonly cursors = new Map<string, FirstSlicePresentationCursor>();

  async read(slotId: FirstSlicePresentationCursor['slotId']): Promise<unknown | null> {
    return this.cursors.get(slotId) ?? null;
  }

  async write(cursor: FirstSlicePresentationCursor): Promise<void> {
    this.cursors.set(cursor.slotId, structuredClone(cursor));
  }

  async delete(slotId: FirstSlicePresentationCursor['slotId']): Promise<void> {
    this.cursors.delete(slotId);
  }
}
