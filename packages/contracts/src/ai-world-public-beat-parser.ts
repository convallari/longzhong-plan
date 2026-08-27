import { stableId } from './ids';
import { AI_WORLD_BEAT_KINDS, AI_WORLD_BEAT_PHASES, type AiWorldPublicBeat } from './ai-world';
import { readArray, readEnum, readObject, readString } from './validation';

export function parseAiWorldPublicBeats(value: unknown): readonly AiWorldPublicBeat[] {
  const context = 'AiWorldEvolutionResponse.beats';
  return readArray(value, context, { minLength: 1, maxLength: 24 }).map((value, index) => {
    const beatContext = `${context}[${index}]`;
    const beat = readObject(value, beatContext);
    const kind = readEnum(beat.kind, AI_WORLD_BEAT_KINDS, `${beatContext}.kind`);
    const phase = readEnum(beat.phase, AI_WORLD_BEAT_PHASES, `${beatContext}.phase`);
    const text = readString(beat.text, `${beatContext}.text`, {
      minLength: 1,
      maxLength: 2_000,
    });
    if (kind === 'dialogue') {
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
                maxLength: 80,
              }),
            }),
        text,
      };
    }
    if (kind === 'ambient_voice') {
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
    return {
      kind,
      phase,
      depictedCharacterIds: readArray(
        beat.depictedCharacterIds ?? [],
        `${beatContext}.depictedCharacterIds`,
        { maxLength: 20 },
      ).map((characterId) =>
        characterId === 'player' ? 'player' : stableId.character(characterId),
      ),
      text,
    };
  });
}
