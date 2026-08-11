import {
  parseAiWorldEvolutionResponse,
  parseWorldSaveEnvelope,
  stableId,
  type AiWorldEvolutionRequest,
  type CharacterId,
  type Clock,
  type WorldSaveEnvelope,
  type WorldSavePort,
  type WorldState,
} from '@longzhong/contracts';
import {
  ACT3_WORLD_CONTENT_VERSION,
  advanceWorldToNextOpportunity,
  advanceWorldClock,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
  nextAct3WorldOpportunity,
  pauseWorld,
  recordPlayerWorldInput,
  resumeWorld,
} from '@longzhong/game-domain';

import type {
  Act3WorldRuntimeView,
  Act3WorldSaveSlotSummary,
  Act3WorldScenePresentation,
  Act3WorldStep,
} from './world-types';

const CHARACTER_NAMES: Readonly<Record<string, string>> = {
  'liu-bei': '刘备',
  'guan-yu': '关羽',
  'zhang-fei': '张飞',
  'zhuge-jun': '诸葛均',
  'cui-zhouping': '崔州平',
  'shi-guangyuan': '石广元',
  'meng-gongwei': '孟公威',
  'huang-chengyan': '黄承彦',
  'longzhong-farmer': '隆中农人',
};

const DUTY_NAMES: Readonly<Record<string, string>> = {
  'duty.act3.retinue-preparation': '随行准备与亲卫照应',
};

const ATTRACTOR_TITLES: Readonly<Record<string, string>> = {
  'attractor.act3.first-visit-absence': '一顾不遇',
  'attractor.act3.second-visit-absence': '二顾不遇',
  'attractor.act3.liu-bei-letter': '刘备亲笔留书，由诸葛均接收',
  'attractor.act3.decide-third-visit': '刘备决定择日第三顾',
};

export interface Act3WorldRuntimeDependencies {
  readonly savePort: WorldSavePort;
  readonly clock: Clock;
}

function actorName(actorId: string): string {
  if (actorId === 'player') return '我';
  if (actorId === 'environment') return '现场';
  return CHARACTER_NAMES[actorId] ?? '在场人物';
}

function linePresentation(actorId: string, eventKind: string) {
  if (actorId === 'player') return { lineKind: 'thought' as const, speakerName: '我' };
  if (actorId === 'environment') return { lineKind: 'narration' as const, speakerName: null };
  if (eventKind === 'history_anchor' || eventKind === 'history_bridge') {
    return { lineKind: 'system' as const, speakerName: null };
  }
  return { lineKind: 'dialogue' as const, speakerName: actorName(actorId) };
}

function progressLabel(state: WorldState): string {
  const firstComplete = state.attractors[0]?.status === 'satisfied';
  const secondComplete = state.attractors[1]?.status === 'satisfied';
  if (secondComplete) return '二顾 · 归途';
  if (firstComplete) return '二顾 · 隆中';
  return state.playerState.locationId === 'location.act3.xinye-residence'
    ? '一顾 · 准备'
    : '一顾 · 隆中';
}

function objectiveLabel(state: WorldState): string {
  if (state.facts['fact.act3.third-visit-decided'] === true) return '择日第三顾';
  if (state.attractors[2]?.status === 'satisfied') return '妥善收束第二次求访';
  if (state.attractors[1]?.status === 'satisfied') return '由刘备亲笔留书';
  if (state.attractors[0]?.status === 'satisfied') return '完成第二次求访';
  return '完成第一次求访';
}

function scenePresentation(
  state: WorldState,
  location: WorldState['locations'][number],
): Act3WorldScenePresentation {
  const presentCharacterNames = state.characterStates
    .filter((character) => character.present && character.locationId === location.locationId)
    .map((character) => actorName(character.characterId));
  const dutyId = state.playerState.dutyIds[0];
  return {
    chapterLabel: '第三幕 · 两顾空山',
    title: location.label,
    progressLabel: progressLabel(state),
    observation: location.description,
    presentCharacterNames,
    objectiveLabel: objectiveLabel(state),
    dutyLabel: dutyId === undefined ? null : (DUTY_NAMES[dutyId] ?? '随行亲卫职责'),
    folio: { left: 2, right: 3 },
    interaction: {
      label: '直接介入',
      prompt: '直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。',
      placeholder: '直接说一句话、问一个问题，或写下此刻准备采取的行动。',
      maxLength: 1_000,
      submitLabel: '介入现场',
      continueLabel: '继续剧情',
      continueSummary: '推进眼前的现场。',
    },
  };
}

export function projectAct3WorldView(state: WorldState): Act3WorldRuntimeView {
  const location = state.locations.find(
    (candidate) => candidate.locationId === state.playerState.locationId,
  );
  if (location === undefined) throw new Error('World player location cannot be projected');
  return {
    contentVersion: state.contentVersion,
    sceneId: state.sceneId,
    revision: state.revision,
    paused: state.paused,
    pauseReason: state.pauseReason,
    location: {
      locationId: location.locationId,
      label: location.label,
      description: location.description,
    },
    events: state.eventLog.map((event) => {
      const presentation = linePresentation(event.actorId, event.kind);
      return {
        eventId: event.eventId,
        revision: event.revision,
        actorId: event.actorId,
        actorName: actorName(event.actorId),
        kind:
          event.actorId === 'player'
            ? 'player'
            : event.kind === 'environment'
              ? 'environment'
              : event.kind === 'history_anchor' || event.kind === 'history_bridge'
                ? 'history'
                : 'character',
        ...presentation,
        text: event.publicText,
        observableAction: event.observableAction,
      };
    }),
    relationships: state.characterStates.map((character) => ({
      characterId: character.characterId,
      characterName: actorName(character.characterId),
      present: character.present && character.locationId === state.playerState.locationId,
      trust: character.trustToPlayer,
      recentEvidence: character.trustEvidence.slice(-5).map((evidence) => ({
        summary: evidence.summary,
        delta: evidence.delta,
        resultingTrust: evidence.resultingTrust,
      })),
    })),
    historyEntries: state.attractors
      .filter((attractor) => attractor.status === 'satisfied')
      .map((attractor) => ({
        attractorId: attractor.attractorId,
        title: ATTRACTOR_TITLES[attractor.attractorId] ?? '现场节点',
      })),
    duties: state.playerState.dutyIds.map((dutyId) => ({
      dutyId,
      label: DUTY_NAMES[dutyId] ?? '随行亲卫职责',
    })),
    scenePresentation: scenePresentation(state, location),
    completed: state.facts['fact.act3.third-visit-decided'] === true,
  };
}

export class Act3WorldRuntime {
  private envelope: WorldSaveEnvelope | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly dependencies: Act3WorldRuntimeDependencies) {}

  snapshot(): Act3WorldRuntimeView {
    if (this.envelope === null) throw new Error('Act3 world runtime has not loaded a save');
    return projectAct3WorldView(this.envelope.state);
  }

  private state(): WorldState {
    if (this.envelope === null) throw new Error('Act3 world runtime has not loaded a save');
    return this.envelope.state;
  }

  async startNew(slotIdInput: unknown): Promise<Act3WorldRuntimeView> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      if ((await this.dependencies.savePort.read(slotId)) !== null) {
        throw new Error(`World save ${slotId} already exists`);
      }
      const now = this.dependencies.clock.nowMs();
      const envelope = parseWorldSaveEnvelope({
        contractVersion: 3,
        slotId,
        contentVersion: ACT3_WORLD_CONTENT_VERSION,
        createdAtMs: now,
        updatedAtMs: now,
        state: createAct3WorldInitialState(),
      });
      await this.dependencies.savePort.write(envelope);
      this.envelope = envelope;
      return this.snapshot();
    });
  }

  async load(slotIdInput: unknown): Promise<Act3WorldRuntimeView> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      const envelope = await this.dependencies.savePort.read(slotId);
      if (envelope === null) throw new Error(`World save ${slotId} does not exist`);
      if (envelope.contentVersion !== ACT3_WORLD_CONTENT_VERSION) {
        throw new RangeError('World save content version is incompatible');
      }
      this.envelope = parseWorldSaveEnvelope(envelope);
      return this.snapshot();
    });
  }

  async listSlots(): Promise<readonly Act3WorldSaveSlotSummary[]> {
    const slotIds = await this.dependencies.savePort.listSlots();
    const summaries = await Promise.all(
      slotIds.map(async (slotId) => {
        const envelope = await this.dependencies.savePort.read(slotId);
        if (envelope === null) return null;
        return {
          slotId,
          updatedAtMs: envelope.updatedAtMs,
          sceneId: envelope.state.sceneId,
          compatible: envelope.contentVersion === ACT3_WORLD_CONTENT_VERSION,
          paused: envelope.state.paused,
          completed: envelope.state.facts['fact.act3.third-visit-decided'] === true,
        } satisfies Act3WorldSaveSlotSummary;
      }),
    );
    return summaries
      .filter((summary): summary is Act3WorldSaveSlotSummary => summary !== null)
      .sort((left, right) => right.updatedAtMs - left.updatedAtMs);
  }

  async deleteSlot(slotIdInput: unknown): Promise<void> {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      await this.dependencies.savePort.delete(slotId);
      if (this.envelope?.slotId === slotId) this.envelope = null;
    });
  }

  requestFor(
    actorId: CharacterId | string,
    requestId: string,
    playerInput?: string,
  ): AiWorldEvolutionRequest {
    return buildAct3WorldEvolutionRequest(this.state(), requestId, actorId, playerInput);
  }

  async submitPlayerInput(
    commandId: string,
    playerText: string,
    requestId: string,
  ): Promise<Act3WorldStep> {
    return this.enqueue(async () => {
      const next = recordPlayerWorldInput(this.state(), commandId, playerText);
      await this.persist(next);
      const opportunity = nextAct3WorldOpportunity(next);
      return {
        view: this.snapshot(),
        request:
          opportunity === null
            ? null
            : buildAct3WorldEvolutionRequest(
                next,
                requestId,
                opportunity.actorId,
                playerText.trim(),
              ),
      };
    });
  }

  async tick(elapsedMs: number, requestId: string): Promise<Act3WorldStep> {
    return this.enqueue(async () => {
      const next = advanceWorldClock(this.state(), elapsedMs);
      if (next !== this.state()) await this.persist(next);
      const opportunity = nextAct3WorldOpportunity(next);
      return {
        view: this.snapshot(),
        request:
          opportunity === null
            ? null
            : buildAct3WorldEvolutionRequest(next, requestId, opportunity.actorId),
      };
    });
  }

  async continueScene(requestId: string): Promise<Act3WorldStep> {
    return this.enqueue(async () => {
      const next = advanceWorldToNextOpportunity(this.state());
      if (next !== this.state()) await this.persist(next);
      const opportunity = nextAct3WorldOpportunity(next);
      return {
        view: this.snapshot(),
        request:
          opportunity === null
            ? null
            : buildAct3WorldEvolutionRequest(next, requestId, opportunity.actorId),
      };
    });
  }

  async commitEvolution(
    request: AiWorldEvolutionRequest,
    responseInput: unknown,
  ): Promise<Act3WorldRuntimeView> {
    return this.enqueue(async () => {
      try {
        const response = parseAiWorldEvolutionResponse(responseInput);
        const next = applyAct3WorldProposal(this.state(), request, response);
        await this.persist(next);
        return this.snapshot();
      } catch (error) {
        await this.persist(pauseWorld(this.state(), 'invalid_proposal'));
        throw error;
      }
    });
  }

  async pause(): Promise<Act3WorldRuntimeView> {
    return this.enqueue(async () => {
      await this.persist(pauseWorld(this.state(), 'player'));
      return this.snapshot();
    });
  }

  async pauseForAiFailure(): Promise<Act3WorldRuntimeView> {
    return this.enqueue(async () => {
      await this.persist(pauseWorld(this.state(), 'ai_failure'));
      return this.snapshot();
    });
  }

  async resume(): Promise<Act3WorldRuntimeView> {
    return this.enqueue(async () => {
      await this.persist(resumeWorld(this.state()));
      return this.snapshot();
    });
  }

  private async persist(state: WorldState): Promise<void> {
    const current = this.envelope;
    if (current === null) throw new Error('Act3 world runtime has not loaded a save');
    const updatedAtMs = Math.max(this.dependencies.clock.nowMs(), current.updatedAtMs + 1);
    const envelope = parseWorldSaveEnvelope({ ...current, updatedAtMs, state });
    await this.dependencies.savePort.write(envelope);
    this.envelope = envelope;
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation, operation);
    this.queue = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }
}

export function createAct3WorldRuntime(
  dependencies: Act3WorldRuntimeDependencies,
): Act3WorldRuntime {
  return new Act3WorldRuntime(dependencies);
}
