import {
  AI_WORLD_OUTCOME_STATUSES,
  assertExactKeys,
  readArray,
  readEnum,
  readObject,
  readString,
  stableId,
  type AiWorldBeatPhase,
  type AiWorldPublicBeat,
  type AiWorldSceneResolution,
  type CharacterId,
} from '@longzhong/contracts';

const SCREENPLAY_SLOT_KEYS = ['stageDirection', 'characterDialogue', 'ambientVoice'] as const;
const WORLD_SCENE_SLOT_KEYS = ['sceneResponse', 'worldActionResult', 'playerActionResult'] as const;
type WorldSceneSlotKey = (typeof WORLD_SCENE_SLOT_KEYS)[number];

function stageDirection(
  value: unknown,
  phase: AiWorldBeatPhase,
  context: string,
): AiWorldPublicBeat {
  if (typeof value === 'string') {
    return {
      kind: 'stage_direction',
      phase,
      text: readString(value, context, { minLength: 1, maxLength: 2_000 }),
    };
  }
  const slot = readObject(value, context);
  assertExactKeys(slot, ['text'], context);
  return {
    kind: 'stage_direction',
    phase,
    text: readString(slot.text, `${context}.text`, { minLength: 1, maxLength: 2_000 }),
  };
}

function characterDialogue(
  value: unknown,
  approvedSpeakerIds: ReadonlySet<CharacterId>,
  phase: AiWorldBeatPhase,
  context: string,
): AiWorldPublicBeat {
  const slot = readObject(value, context);
  assertExactKeys(slot, ['speakerId', 'addressedCharacterIds', 'delivery', 'text'], context);
  const speakerId = stableId.character(slot.speakerId);
  if (!approvedSpeakerIds.has(speakerId)) {
    throw new TypeError(`${context}.speakerId is not an approved scene actor`);
  }
  return {
    kind: 'dialogue',
    phase,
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

function ambientVoice(value: unknown, phase: AiWorldBeatPhase, context: string): AiWorldPublicBeat {
  const slot = readObject(value, context);
  assertExactKeys(slot, ['sourceLabel', 'text'], context);
  return {
    kind: 'ambient_voice',
    phase,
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
  phase: AiWorldBeatPhase,
  minLength = 1,
): readonly AiWorldPublicBeat[] {
  const context = 'ProviderWorldScreenplay';
  const approvedSpeakers = new Set(approvedSpeakerIds);
  const screenplay = readArray(Array.isArray(value) ? value : [value], context, {
    minLength,
    maxLength: 24,
  });
  return screenplay.map((value, index) => {
    const itemContext = `${context}[${index}]`;
    if (typeof value === 'string') {
      return stageDirection(value, phase, itemContext);
    }
    const item = readObject(value, itemContext);
    if (Object.keys(item).length === 1 && item.text !== undefined) {
      return stageDirection(item, phase, itemContext);
    }
    const populatedSlots = SCREENPLAY_SLOT_KEYS.filter(
      (key) => item[key] !== undefined && item[key] !== null,
    );
    if (populatedSlots.length !== 1) {
      throw new TypeError(`${itemContext} must contain exactly one semantic slot`);
    }
    const slot = populatedSlots[0]!;
    if (slot === 'stageDirection') {
      return stageDirection(item[slot], phase, `${itemContext}.${slot}`);
    }
    if (slot === 'characterDialogue') {
      return characterDialogue(item[slot], approvedSpeakers, phase, `${itemContext}.${slot}`);
    }
    return ambientVoice(item[slot], phase, `${itemContext}.${slot}`);
  });
}

function normalizeOptionalProviderWorldScreenplay(
  value: unknown,
  approvedSpeakerIds: readonly CharacterId[],
  phase: AiWorldBeatPhase,
) {
  if (typeof value === 'string' && value.trim().length === 0) return [];
  return normalizeProviderWorldScreenplay(value, approvedSpeakerIds, phase, 0);
}

function resolutionStatus(value: unknown, context: string) {
  return readEnum(value, AI_WORLD_OUTCOME_STATUSES, `${context}.status`);
}

function sceneResponseStatus(value: unknown, context: string) {
  // Providers sometimes copy an open allowed action's completion into the private scene status.
  // A rendered scene response has happened successfully while its surrounding hook remains open.
  if (value === 'open') return 'success' as const;
  return resolutionStatus(value, context);
}

function canonicalProviderWorldScene(value: unknown, expectedSlot: WorldSceneSlotKey | undefined) {
  const context = 'ProviderWorldScene';
  const scene = readObject(value, context);
  if (expectedSlot === undefined) return scene;
  const keys = Object.keys(scene);
  if (
    scene.status !== undefined &&
    scene.screenplay !== undefined &&
    keys.every((key) => key === 'status' || key === 'screenplay')
  ) {
    if (expectedSlot === 'sceneResponse') {
      return { sceneResponse: { status: scene.status, screenplay: scene.screenplay } };
    }
    if (expectedSlot === 'worldActionResult') {
      return {
        worldActionResult: { status: scene.status, before: [], result: scene.screenplay },
      };
    }
    return { playerActionResult: { status: scene.status, result: scene.screenplay } };
  }
  if (
    expectedSlot === 'worldActionResult' &&
    scene.status !== undefined &&
    scene.before !== undefined &&
    scene.result !== undefined &&
    keys.every((key) => key === 'status' || key === 'before' || key === 'result')
  ) {
    return {
      worldActionResult: {
        status: scene.status,
        before: scene.before,
        result: scene.result,
      },
    };
  }
  if (
    expectedSlot === 'playerActionResult' &&
    scene.status !== undefined &&
    scene.result !== undefined &&
    keys.every((key) => key === 'status' || key === 'result')
  ) {
    return { playerActionResult: { status: scene.status, result: scene.result } };
  }
  if (
    scene.status !== undefined &&
    scene[expectedSlot] !== undefined &&
    keys.every((key) => key === 'status' || key === expectedSlot)
  ) {
    const slot = readObject(scene[expectedSlot], `${context}.${expectedSlot}`);
    if (slot.status === scene.status) return { [expectedSlot]: scene[expectedSlot] };
  }
  return scene;
}

export function normalizeProviderWorldScene(
  value: unknown,
  approvedSpeakerIds: readonly CharacterId[],
  expectedSlot?: WorldSceneSlotKey,
): { readonly resolution: AiWorldSceneResolution; readonly beats: readonly AiWorldPublicBeat[] } {
  const context = 'ProviderWorldScene';
  const scene = canonicalProviderWorldScene(value, expectedSlot);
  assertExactKeys(scene, WORLD_SCENE_SLOT_KEYS, context);
  const populatedSlots = WORLD_SCENE_SLOT_KEYS.filter(
    (key) => scene[key] !== undefined && scene[key] !== null,
  );
  if (populatedSlots.length !== 1) {
    throw new TypeError(`${context} must contain exactly one scene resolution slot`);
  }
  const selected = populatedSlots[0]!;
  const slotContext = `${context}.${selected}`;
  const slot = readObject(scene[selected], slotContext);
  if (selected === 'sceneResponse') {
    assertExactKeys(slot, ['status', 'screenplay'], slotContext);
    return {
      resolution: { kind: 'scene_response', status: sceneResponseStatus(slot.status, slotContext) },
      beats: normalizeProviderWorldScreenplay(slot.screenplay, approvedSpeakerIds, 'current_scene'),
    };
  }
  if (selected === 'worldActionResult') {
    assertExactKeys(slot, ['status', 'before', 'result'], slotContext);
    const before = normalizeOptionalProviderWorldScreenplay(
      slot.before,
      approvedSpeakerIds,
      'current_scene',
    );
    const result = normalizeProviderWorldScreenplay(
      slot.result,
      approvedSpeakerIds,
      'action_result',
      0,
    );
    if (result.length === 0) {
      throw new TypeError(`${slotContext} must contain at least one visible result beat`);
    }
    return {
      resolution: {
        kind: 'world_action_result',
        status: resolutionStatus(slot.status, slotContext),
      },
      beats: [...before, ...result],
    };
  }
  assertExactKeys(slot, ['status', 'result'], slotContext);
  return {
    resolution: {
      kind: 'player_action_result',
      status: resolutionStatus(slot.status, slotContext),
    },
    beats: normalizeProviderWorldScreenplay(slot.result, approvedSpeakerIds, 'action_result'),
  };
}
