import { stableId } from './ids';
import { AI_WORLD_BEAT_KINDS, AI_WORLD_BEAT_PHASES, type AiWorldPublicBeat } from './ai-world';
import { assertExactKeys, readArray, readEnum, readObject, readString } from './validation';

export function parseAiWorldPublicBeats(value: unknown): readonly AiWorldPublicBeat[] {
  const context = 'AiWorldEvolutionResponse.beats';
  return readArray(value, context, { minLength: 1, maxLength: 8 }).map((value, index) => {
    const beatContext = `${context}[${index}]`;
    const beat = readObject(value, beatContext);
    const kind = readEnum(beat.kind, AI_WORLD_BEAT_KINDS, `${beatContext}.kind`);
    const phase = readEnum(beat.phase, AI_WORLD_BEAT_PHASES, `${beatContext}.phase`);
    const text = readString(beat.text, `${beatContext}.text`, {
      minLength: 1,
      maxLength: kind === 'stage_direction' ? 180 : 360,
    });
    if (kind === 'dialogue') {
      assertExactKeys(
        beat,
        ['kind', 'phase', 'speakerId', 'addressedCharacterIds', 'delivery', 'text'],
        beatContext,
      );
      return {
        kind,
        phase,
        speakerId: stableId.character(beat.speakerId),
        addressedCharacterIds: readArray(
          beat.addressedCharacterIds,
          `${beatContext}.addressedCharacterIds`,
          { maxLength: 20 },
        ).map((characterId) =>
          characterId === 'player' ? 'player' : stableId.character(characterId),
        ),
        ...(beat.delivery === undefined
          ? {}
          : {
              delivery: readString(beat.delivery, `${beatContext}.delivery`, {
                minLength: 1,
                maxLength: 16,
              }),
            }),
        text,
      };
    }
    if (kind === 'ambient_voice') {
      assertExactKeys(beat, ['kind', 'phase', 'sourceLabel', 'text'], beatContext);
      return {
        kind,
        phase,
        sourceLabel: readString(beat.sourceLabel, `${beatContext}.sourceLabel`, {
          minLength: 1,
          maxLength: 80,
        }),
        text,
      };
    }
    assertExactKeys(beat, ['kind', 'phase', 'text'], beatContext);
    return { kind, phase, text };
  });
}
