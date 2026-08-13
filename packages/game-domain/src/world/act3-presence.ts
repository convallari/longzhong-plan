import { stableId, type CharacterId, type WorldState } from '@longzhong/contracts';

import { ACT3_WORLD_LOCATIONS } from './act3-state';

interface Act3PresenceRule {
  readonly characterId: CharacterId;
  readonly locationId: string;
  readonly when: (state: WorldState) => boolean;
}

const LOCAL_PRESENCE_RULES: readonly Act3PresenceRule[] = [
  {
    characterId: stableId.character('cottage-boy'),
    locationId: ACT3_WORLD_LOCATIONS.cottage,
    when: (state) => state.attractors[0]?.status !== 'satisfied',
  },
  {
    characterId: stableId.character('longzhong-farmer'),
    locationId: ACT3_WORLD_LOCATIONS.foothill,
    when: (state) => state.attractors[0]?.status !== 'satisfied',
  },
  {
    characterId: stableId.character('cui-zhouping'),
    locationId: ACT3_WORLD_LOCATIONS.returnRoad,
    when: (state) =>
      state.attractors[0]?.status === 'satisfied' && state.attractors[1]?.status !== 'satisfied',
  },
  {
    characterId: stableId.character('shi-guangyuan'),
    locationId: ACT3_WORLD_LOCATIONS.village,
    when: (state) =>
      state.attractors[0]?.status === 'satisfied' && state.attractors[1]?.status !== 'satisfied',
  },
  {
    characterId: stableId.character('meng-gongwei'),
    locationId: ACT3_WORLD_LOCATIONS.village,
    when: (state) =>
      state.attractors[0]?.status === 'satisfied' && state.attractors[1]?.status !== 'satisfied',
  },
  {
    characterId: stableId.character('zhuge-jun'),
    locationId: ACT3_WORLD_LOCATIONS.cottage,
    when: (state) =>
      state.attractors[0]?.status === 'satisfied' &&
      state.facts['fact.act3.returned-after-first-visit'] === true,
  },
  {
    characterId: stableId.character('huang-chengyan'),
    locationId: ACT3_WORLD_LOCATIONS.returnRoad,
    when: (state) => state.facts['fact.act3.letter-received-by-zhuge-jun'] === true,
  },
];

const ENCOUNTER_FACTS: Readonly<Record<string, string>> = {
  'longzhong-farmer': 'fact.act3.encountered-longzhong-farmer',
  'cottage-boy': 'fact.act3.encountered-cottage-boy',
  'cui-zhouping': 'fact.act3.encountered-cui-zhouping',
  'shi-guangyuan': 'fact.act3.encountered-shi-meng',
  'meng-gongwei': 'fact.act3.encountered-shi-meng',
  'zhuge-jun': 'fact.act3.encountered-zhuge-jun',
  'huang-chengyan': 'fact.act3.encountered-huang-chengyan',
};

export function act3EncounterFactId(characterId: CharacterId): string | null {
  return ENCOUNTER_FACTS[characterId] ?? null;
}

export function act3NearbyLocalCharacterIds(
  state: WorldState,
  destinationLocationId: string,
): ReadonlySet<CharacterId> {
  return new Set(
    LOCAL_PRESENCE_RULES.filter(
      (rule) => rule.locationId === destinationLocationId && rule.when(state),
    ).map((rule) => rule.characterId),
  );
}

export function act3VisibleLocalCharacterIds(
  state: WorldState,
  destinationLocationId: string,
): ReadonlySet<CharacterId> {
  return new Set(
    [...act3NearbyLocalCharacterIds(state, destinationLocationId)].filter((characterId) => {
      const factId = ENCOUNTER_FACTS[characterId];
      return factId !== undefined && state.facts[factId] === true;
    }),
  );
}
