import {
  WORLD_STATE_SCHEMA_VERSION,
  parseWorldState,
  stableId,
  type WorldCharacterMemoryDepth,
  type WorldState,
} from '@longzhong/contracts';

const LOCATION = {
  xinye: 'location.act3.xinye-residence',
  road: 'location.act3.longzhong-road',
  foothill: 'location.act3.longzhong-foothill',
  cottage: 'location.act3.cottage-exterior',
  village: 'location.act3.longzhong-village',
  returnRoad: 'location.act3.return-road',
} as const;

function character(
  characterId: string,
  locationId: string,
  present: boolean,
  memoryDepth: WorldCharacterMemoryDepth,
  trustToPlayer: number,
  goalSummaries: readonly string[],
  emotionalState: string,
  knownFactIds: readonly string[] = [],
) {
  const initialDecision: Readonly<Record<string, number>> = {
    'liu-bei': 3_000,
    'guan-yu': 20_000,
    'zhang-fei': 35_000,
  };
  return {
    characterId,
    locationId,
    present,
    memoryDepth,
    trustToPlayer,
    trustEvidence: [],
    beliefs: [],
    knowledge: knownFactIds.map((factId, index) => ({
      knowledgeId: `knowledge.act3.${characterId}.${index + 1}`,
      factId,
      sourceKind: 'reported' as const,
      sourceEventId: null,
    })),
    intentions: goalSummaries.map((summary, index) => ({
      intentionId: `intention.act3.${characterId}.${index + 1}`,
      summary,
      urgency: index === 0 ? ('high' as const) : ('normal' as const),
      status: 'active' as const,
      sourceEventId: null,
    })),
    commitments: [],
    unresolvedMatters: [],
    relationshipToPlayer: {
      attitude: trustToPlayer >= 55 ? ('receptive' as const) : ('neutral' as const),
      sourceEventId: null,
    },
    emotionalState,
    memoryEventIds: [],
    nextDecisionAtMs: present ? (initialDecision[characterId] ?? 60_000) : 86_400_000,
  };
}

function act3Locations() {
  return [
    {
      locationId: LOCATION.xinye,
      label: '新野住处',
      description: '徐庶荐举卧龙后不久，案上礼单与行装尚未收起，门外马匹待备。',
      tags: ['settlement', 'preparation'],
    },
    {
      locationId: LOCATION.road,
      label: '隆中山道',
      description: '新野通往卧龙岗的道路，村舍、田垄与山林彼此相接。',
      tags: ['road', 'travel'],
    },
    {
      locationId: LOCATION.foothill,
      label: '卧龙岗下',
      description: '农人往来、山歌可闻，求访者尚未走到草庐门前。',
      tags: ['rural', 'social'],
    },
    {
      locationId: LOCATION.cottage,
      label: '草庐外',
      description: '柴门、松竹与田畦相邻，屋内声息难辨，主人是否在家仍需当场询问。',
      tags: ['cottage', 'history-sensitive'],
    },
    {
      locationId: LOCATION.village,
      label: '隆中村舍',
      description: '本地人和往来名士暂歇交谈的地方。',
      tags: ['rural', 'shelter'],
    },
    {
      locationId: LOCATION.returnRoad,
      label: '隆中归途',
      description: '来路渐远，山风穿过田垄，返程的人可以交谈，也可以停步观察。',
      tags: ['road', 'reflection'],
    },
  ];
}

function coreCharacters() {
  return [
    character(
      'liu-bei',
      LOCATION.xinye,
      true,
      'core',
      55,
      ['亲往隆中求访诸葛亮', '让随行准备不失礼数'],
      '郑重而有所期待',
      ['fact.act2.xushu-recommended-kongming'],
    ),
    character(
      'guan-yu',
      LOCATION.xinye,
      true,
      'core',
      45,
      ['护卫兄长', '核验卧龙之名是否有实'],
      '持重而保留判断',
      ['fact.act2.xushu-recommended-kongming'],
    ),
    character(
      'zhang-fei',
      LOCATION.xinye,
      true,
      'core',
      45,
      ['护卫兄长', '不让求贤礼数变成对兄长的轻慢'],
      '不耐空名但愿随行',
      ['fact.act2.xushu-recommended-kongming'],
    ),
  ];
}

function localCharacters() {
  return [
    character(
      'cottage-boy',
      LOCATION.cottage,
      false,
      'transient',
      30,
      ['照看柴门并如实说明先生是否在家'],
      '守礼而谨慎',
    ),
    character(
      'zhuge-jun',
      LOCATION.cottage,
      false,
      'supporting',
      30,
      ['照看家中事务', '如实转达来客留下的信息'],
      '平静',
    ),
    character(
      'cui-zhouping',
      LOCATION.returnRoad,
      false,
      'supporting',
      30,
      ['观察求贤者如何理解时势与治乱'],
      '疏朗而审慎',
    ),
    character(
      'shi-guangyuan',
      LOCATION.village,
      false,
      'supporting',
      30,
      ['访友论学，不替孔明作出承诺'],
      '从容',
    ),
    character(
      'meng-gongwei',
      LOCATION.village,
      false,
      'supporting',
      30,
      ['访友论学，不把名声当作答案'],
      '从容',
    ),
    character(
      'huang-chengyan',
      LOCATION.returnRoad,
      false,
      'supporting',
      30,
      ['观察来客求贤是否只有急切'],
      '旷达',
    ),
    character(
      'longzhong-farmer',
      LOCATION.foothill,
      false,
      'transient',
      35,
      ['照看田亩', '按自己所知回应来客'],
      '平常',
    ),
  ];
}

function act3Characters() {
  return [...coreCharacters(), ...localCharacters()];
}

export const ACT3_WORLD_CONTENT_VERSION = 'world-live-ai-006';

export function createAct3WorldInitialState(
  contentVersion = ACT3_WORLD_CONTENT_VERSION,
): WorldState {
  return parseWorldState({
    schemaVersion: WORLD_STATE_SCHEMA_VERSION,
    contentVersion,
    chapterId: 'longzhong',
    actId: 'act3.two-visits',
    sceneId: 'scene.act3.prepare-first-visit',
    revision: 0,
    simulationTimeMs: 0,
    paused: false,
    pauseReason: null,
    playerState: {
      roleId: 'role.time-displaced-household-guard',
      locationId: LOCATION.xinye,
      dutyIds: ['duty.act3.retinue-preparation'],
    },
    locations: act3Locations(),
    characterStates: act3Characters(),
    facts: {
      'fact.act2.xushu-recommended-kongming': true,
      'fact.act3.visit-count': 0,
      'fact.act3.player-met-kongming': false,
      'fact.act3.returned-after-first-visit': false,
      'fact.act3.encountered-longzhong-farmer': false,
      'fact.act3.encountered-cottage-boy': false,
      'fact.act3.encountered-cui-zhouping': false,
      'fact.act3.second-visit-prepared': false,
      'fact.act3.snow-objection-addressed': false,
      'fact.act3.encountered-shi-meng': false,
      'fact.act3.encountered-zhuge-jun': false,
      'fact.act3.encountered-huang-chengyan': false,
      'fact.act3.second-visit-arrived': false,
      'fact.act3.letter-written-by-liu-bei': false,
      'fact.act3.letter-received-by-zhuge-jun': false,
      'fact.act3.third-visit-decided': false,
    },
    attractors: [
      'attractor.act3.first-visit-absence',
      'attractor.act3.second-visit-absence',
      'attractor.act3.liu-bei-letter',
      'attractor.act3.decide-third-visit',
    ].map((attractorId) => ({
      attractorId,
      status: 'pending',
      pressure: 0,
      satisfiedByEventId: null,
    })),
    eventLog: [],
    processedCommandIds: [],
    activeInteraction: null,
    interactionObligations: [],
    campaign: {
      metrics: {
        insight: 50,
        execution: 50,
        coordination: 50,
        integrity: 50,
      },
      metricEvidence: [],
      playerKnowledge: [],
      actionEvidence: [],
      actionResolutions: [],
      pendingPlayerResponse: null,
      completedOpportunityIds: [],
      actStartedAtMs: 0,
      crossActDutyIds: [],
      actSummaries: [],
      biography: { status: 'pending', text: null, citedSourceIds: [] },
      completionStatus: 'playing',
    },
  });
}

const LEGACY_CONTENT_VERSIONS = new Set([
  'world-live-ai-001',
  'world-live-ai-002',
  'world-live-ai-003',
  'world-live-ai-004',
  'world-live-ai-005',
]);

const LEGACY_SCENE_NARRATION_ACTIONS = new Set([
  'world-action.act3.advance-story',
  'world-action.act3.observe-situation',
  'world-action.act3.move',
  'world-action.act3.wait',
  'world-action.act3.liu-bei-write-letter',
]);

/** Adds only state introduced by newer content; accepted events and existing continuity win. */
export function upgradeAct3WorldContent(state: WorldState): WorldState {
  if (state.contentVersion === ACT3_WORLD_CONTENT_VERSION) return state;
  if (!LEGACY_CONTENT_VERSIONS.has(state.contentVersion)) {
    throw new RangeError('World save content version is incompatible');
  }
  const baseline = createAct3WorldInitialState();
  const existingIds = new Set(state.characterStates.map((character) => character.characterId));
  const establishedIds = new Set(state.eventLog.flatMap((event) => event.establishedCharacterIds));
  const actionOccurred = (actionTag: string) =>
    state.eventLog.some((event) => event.actionTag === actionTag);
  const encountered = (characterId: string, factId: string) => {
    const id = stableId.character(characterId);
    return (
      state.facts[factId] === true ||
      establishedIds.has(id) ||
      state.eventLog.some(
        (event) => event.actorId === id || event.audienceCharacterIds.includes(id),
      )
    );
  };
  return parseWorldState({
    ...state,
    contentVersion: ACT3_WORLD_CONTENT_VERSION,
    eventLog: state.eventLog.map((event) => {
      if (!LEGACY_SCENE_NARRATION_ACTIONS.has(event.actionTag)) return event;
      return {
        ...event,
        kind: 'npc_action' as const,
        audienceCharacterIds: [],
        beats: event.beats.map((beat) =>
          beat.kind === 'dialogue'
            ? {
                kind: 'stage_direction' as const,
                phase: beat.phase,
                depictedCharacterIds: [beat.speakerId],
                text: beat.text,
              }
            : beat,
        ),
      };
    }),
    characterStates: [
      ...state.characterStates,
      ...baseline.characterStates.filter((character) => !existingIds.has(character.characterId)),
    ],
    facts: {
      ...baseline.facts,
      ...state.facts,
      'fact.act3.encountered-longzhong-farmer': encountered(
        'longzhong-farmer',
        'fact.act3.encountered-longzhong-farmer',
      ),
      'fact.act3.encountered-cottage-boy': encountered(
        'cottage-boy',
        'fact.act3.encountered-cottage-boy',
      ),
      'fact.act3.encountered-cui-zhouping': encountered(
        'cui-zhouping',
        'fact.act3.encountered-cui-zhouping',
      ),
      'fact.act3.second-visit-prepared':
        state.facts['fact.act3.second-visit-prepared'] === true ||
        actionOccurred('world-action.act3.prepare-second-visit'),
      'fact.act3.snow-objection-addressed':
        state.facts['fact.act3.snow-objection-addressed'] === true ||
        actionOccurred('world-action.act3.raise-snow-objection'),
      'fact.act3.encountered-shi-meng':
        encountered('shi-guangyuan', 'fact.act3.encountered-shi-meng') ||
        encountered('meng-gongwei', 'fact.act3.encountered-shi-meng'),
      'fact.act3.encountered-zhuge-jun': encountered(
        'zhuge-jun',
        'fact.act3.encountered-zhuge-jun',
      ),
      'fact.act3.encountered-huang-chengyan': encountered(
        'huang-chengyan',
        'fact.act3.encountered-huang-chengyan',
      ),
    },
  });
}

export const ACT3_WORLD_LOCATIONS = LOCATION;
