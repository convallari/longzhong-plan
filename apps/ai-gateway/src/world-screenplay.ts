import {
  AI_WORLD_BEAT_PHASES,
  readArray,
  readEnum,
  readObject,
  readString,
  stableId,
  type AiWorldPublicBeat,
  type CharacterId,
} from '@longzhong/contracts';

const SCREENPLAY_SLOT_KEYS = ['stageDirection', 'characterDialogue', 'ambientVoice'] as const;

function stageDirection(value: unknown, context: string): AiWorldPublicBeat {
  const slot = readObject(value, context);
  return {
    kind: 'stage_direction',
    phase: readEnum(slot.phase, AI_WORLD_BEAT_PHASES, `${context}.phase`),
    text: readString(slot.text, `${context}.text`, { minLength: 1, maxLength: 2_000 }),
  };
}

function characterDialogue(
  value: unknown,
  approvedSpeakerIds: ReadonlySet<CharacterId>,
  context: string,
): AiWorldPublicBeat {
  const slot = readObject(value, context);
  const speakerId = stableId.character(slot.speakerId);
  if (!approvedSpeakerIds.has(speakerId)) {
    throw new TypeError(`${context}.speakerId is not an approved scene actor`);
  }
  return {
    kind: 'dialogue',
    phase: readEnum(slot.phase, AI_WORLD_BEAT_PHASES, `${context}.phase`),
    speakerId,
    addressedCharacterIds: readArray(
      slot.addressedCharacterIds,
      `${context}.addressedCharacterIds`,
      { maxLength: 20 },
    ).map((characterId) => (characterId === 'player' ? 'player' : stableId.character(characterId))),
    ...(slot.delivery === undefined
      ? {}
      : {
          delivery: readString(slot.delivery, `${context}.delivery`, {
            minLength: 1,
            maxLength: 80,
          }),
        }),
    text: readString(slot.text, `${context}.text`, { minLength: 1, maxLength: 2_000 }),
  };
}

function ambientVoice(value: unknown, context: string): AiWorldPublicBeat {
  const slot = readObject(value, context);
  return {
    kind: 'ambient_voice',
    phase: readEnum(slot.phase, AI_WORLD_BEAT_PHASES, `${context}.phase`),
    sourceLabel: readString(slot.sourceLabel, `${context}.sourceLabel`, {
      minLength: 1,
      maxLength: 80,
    }),
    text: readString(slot.text, `${context}.text`, { minLength: 1, maxLength: 2_000 }),
  };
}

export function normalizeProviderWorldScreenplay(
  value: unknown,
  approvedSpeakerIds: readonly CharacterId[],
): readonly AiWorldPublicBeat[] {
  const context = 'ProviderWorldScreenplay';
  const approvedSpeakers = new Set(approvedSpeakerIds);
  return readArray(value, context, { minLength: 1, maxLength: 24 }).map((value, index) => {
    const itemContext = `${context}[${index}]`;
    const item = readObject(value, itemContext);
    const populatedSlots = SCREENPLAY_SLOT_KEYS.filter(
      (key) => item[key] !== undefined && item[key] !== null,
    );
    if (populatedSlots.length !== 1) {
      throw new TypeError(`${itemContext} must contain exactly one semantic slot`);
    }
    const slot = populatedSlots[0]!;
    if (slot === 'stageDirection') return stageDirection(item[slot], `${itemContext}.${slot}`);
    if (slot === 'characterDialogue') {
      return characterDialogue(item[slot], approvedSpeakers, `${itemContext}.${slot}`);
    }
    return ambientVoice(item[slot], `${itemContext}.${slot}`);
  });
}
