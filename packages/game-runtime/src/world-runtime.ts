import {
  WORLD_SAVE_CONTRACT_VERSION,
  parseAiSceneArbitrationResponse,
  parseAiWorldEvolutionResponse,
  parseWorldState,
  parseWorldSaveEnvelope,
  stableId,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
  type CharacterId,
  type Clock,
  type WorldEvent,
  type WorldSaveEnvelope,
  type WorldSavePort,
  type WorldState,
} from '@longzhong/contracts';
import { characterContinuityProfile } from '@longzhong/chapter-content';
import {
  ACT3_WORLD_CONTENT_VERSION,
  advanceWorldToNextOpportunity,
  advanceWorldClock,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  buildAct3SceneArbitrationRequest,
  commitAct3SceneArbitration,
  createAct3WorldInitialState,
  nextAct3WorldOpportunity,
  nextInteractionTurn,
  pauseWorld,
  replayAct3PresentationTimeline,
  recordPlayerWorldInput,
  resumeWorld,
  sceneActionActorId,
  upgradeAct3WorldContent,
} from '@longzhong/game-domain';

import type {
  Act3WorldRuntimeView,
  Act3WorldSaveSlotSummary,
  Act3WorldScenePresentation,
  Act3WorldStep,
  Act3WorldInteractionStep,
} from './world-types';
import { dutyLabel, objectiveLabel } from './act3-scene-objectives';
import { listAct3WorldSaveSlots } from './world-save-directory';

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
  'cottage-boy': '草庐童子',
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

const ATTITUDE_LABELS: Readonly<Record<string, string>> = {
  neutral: '按职分相待',
  receptive: '愿意听取',
  wary: '有所保留',
  irritated: '明显不悦',
  hostile: '公开敌意',
};

function beatPresentation(actorId: string, kind: WorldEvent['beats'][number]['kind']) {
  if (kind === 'player_input') return { lineKind: 'thought' as const, speakerName: '我' };
  if (kind === 'dialogue') {
    return { lineKind: 'dialogue' as const, speakerName: actorName(actorId) };
  }
  if (kind === 'ambient_voice') {
    return { lineKind: 'ambient_voice' as const, speakerName: null };
  }
  if (kind === 'system') return { lineKind: 'system' as const, speakerName: null };
  return { lineKind: 'narration' as const, speakerName: null };
}

function progressLabel(state: WorldState): string {
  const firstComplete = state.attractors[0]?.status === 'satisfied';
  const secondComplete = state.attractors[1]?.status === 'satisfied';
  if (secondComplete) return '二顾 · 归途';
  if (firstComplete) {
    if (state.facts['fact.act3.second-visit-arrived'] === true) return '二顾 · 隆中';
    if (state.facts['fact.act3.returned-after-first-visit'] === true) return '两顾之间 · 归途';
    return '一顾 · 未遇';
  }
  return state.playerState.locationId === 'location.act3.xinye-residence'
    ? '一顾 · 准备'
    : '一顾 · 隆中';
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
    dutyLabel: dutyId === undefined ? null : dutyLabel(state),
    folio: { left: 2, right: 3 },
    interaction: {
      label: '直接介入',
      prompt: '直接写下想说的话或准备采取的行动。原话会立即进入现场，人物与后续事件会接着它回应。',
      placeholder: '直接说一句话、问一个问题，或写下此刻准备采取的行动。',
      maxLength: 1_000,
      submitLabel: '介入现场',
      continueLabel: '继续剧情',
      continueSummary: '暂不发言，让眼前人物处理下一件事。',
    },
  };
}

function eventKind(event: WorldEvent): Act3WorldRuntimeView['events'][number]['kind'] {
  if (event.actorId === 'player') return 'player';
  if (event.kind === 'environment') return 'environment';
  if (event.kind === 'history_anchor' || event.kind === 'history_bridge') return 'history';
  return 'character';
}

function projectWorldEvents(
  state: WorldState,
  presentationTimeline: readonly WorldState[],
): Act3WorldRuntimeView['events'] {
  return state.eventLog.map((event, index) => {
    const eventState = presentationTimeline[index];
    if (eventState === undefined) throw new Error('World event presentation state is missing');
    const priorEventState =
      index === 0
        ? createAct3WorldInitialState(state.contentVersion)
        : presentationTimeline[index - 1];
    if (priorEventState === undefined) throw new Error('World prior presentation state is missing');
    const primaryState = event.destinationLocationId !== null ? priorEventState : eventState;
    const eventLocation = eventState.locations.find(
      (candidate) => candidate.locationId === eventState.playerState.locationId,
    );
    const primaryLocation = primaryState.locations.find(
      (candidate) => candidate.locationId === primaryState.playerState.locationId,
    );
    if (eventLocation === undefined || primaryLocation === undefined) {
      throw new Error('World event location cannot be projected');
    }
    const primaryBoundaryKey = `${primaryState.sceneId}:${primaryState.playerState.locationId}`;
    const actionBoundaryKey = `${eventState.sceneId}:${eventState.playerState.locationId}`;
    const primaryPresentation = scenePresentation(primaryState, primaryLocation);
    const actionPresentation = scenePresentation(eventState, eventLocation);
    return {
      eventId: event.eventId,
      revision: event.revision,
      actorId: event.actorId,
      actorName: actorName(event.actorId),
      kind: eventKind(event),
      beats: event.beats.map((beat, beatIndex) => ({
        beatIndex,
        kind: beat.kind,
        phase: beat.phase,
        ...beatPresentation(event.actorId, beat.kind),
        ...(beat.kind === 'ambient_voice' ? { speakerName: beat.sourceLabel } : {}),
        text: beat.text,
        sceneBoundaryKey: beat.phase === 'action_result' ? actionBoundaryKey : primaryBoundaryKey,
        scenePresentation:
          beat.phase === 'action_result' ? actionPresentation : primaryPresentation,
      })),
      sceneBoundaryKey: primaryBoundaryKey,
      scenePresentation: primaryPresentation,
      destinationSceneBoundaryKey: actionBoundaryKey,
      destinationScenePresentation: actionPresentation,
    };
  });
}

export function projectAct3WorldView(state: WorldState): Act3WorldRuntimeView {
  const location = state.locations.find(
    (candidate) => candidate.locationId === state.playerState.locationId,
  );
  if (location === undefined) throw new Error('World player location cannot be projected');
  const presentationTimeline = replayAct3PresentationTimeline(state);
  return {
    contentVersion: state.contentVersion,
    sceneId: state.sceneId,
    revision: state.revision,
    paused: state.paused,
    pauseReason: state.pauseReason,
    interactionStage: state.activeInteraction?.stage ?? null,
    location: {
      locationId: location.locationId,
      label: location.label,
      description: location.description,
    },
    events: projectWorldEvents(state, presentationTimeline),
    relationships: state.characterStates.map((character) => {
      const profile = characterContinuityProfile(character.characterId);
      return {
        characterId: character.characterId,
        characterName: actorName(character.characterId),
        present: character.present && character.locationId === state.playerState.locationId,
        publicRole: profile?.publicRole ?? '现场人物',
        baseRelationToPlayer: profile?.baseRelationToPlayer ?? '关系尚未明确。',
        attitude: ATTITUDE_LABELS[character.relationshipToPlayer.attitude] ?? '态度尚不明确',
        manifestedRecognition:
          character.trustEvidence.at(-1)?.summary ?? '目前只按公开身份和职分相待。',
        recentEvidence: character.trustEvidence.slice(-5).map((evidence) => ({
          summary: evidence.summary,
        })),
        visibleOpenMatters: character.unresolvedMatters
          .filter((matter) => matter.playerVisible && matter.status === 'open')
          .map((matter) => matter.summary),
      };
    }),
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
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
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
      const upgradingContent = envelope.contentVersion !== ACT3_WORLD_CONTENT_VERSION;
      const upgradedState = upgradingContent
        ? upgradeAct3WorldContent(envelope.state)
        : envelope.state;
      this.envelope = parseWorldSaveEnvelope(
        !upgradingContent
          ? envelope
          : {
              ...envelope,
              contentVersion: ACT3_WORLD_CONTENT_VERSION,
              state: upgradedState,
            },
      );
      if (upgradingContent) await this.dependencies.savePort.write(this.envelope);
      return this.snapshot();
    });
  }

  async listSlots(): Promise<readonly Act3WorldSaveSlotSummary[]> {
    return listAct3WorldSaveSlots(this.dependencies.savePort);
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
  ): Promise<Act3WorldInteractionStep> {
    return this.enqueue(async () => {
      const next = recordPlayerWorldInput(this.state(), commandId, playerText);
      await this.persist(next);
      return {
        view: this.snapshot(),
        arbitrationRequest: buildAct3SceneArbitrationRequest(next, requestId),
      };
    });
  }

  arbitrationFor(requestId: string): AiSceneArbitrationRequest {
    return buildAct3SceneArbitrationRequest(this.state(), requestId);
  }

  async reconsiderSilentInteractionForRetry(): Promise<boolean> {
    return this.enqueue(async () => {
      const state = this.state();
      const interaction = state.activeInteraction;
      if (
        interaction === null ||
        interaction.stage !== 'awaiting_scene_action' ||
        interaction.plannedTurns.length > 0 ||
        interaction.completedActorIds.length > 0
      ) {
        return false;
      }
      const next = parseWorldState({
        ...state,
        activeInteraction: { ...interaction, stage: 'awaiting_arbitration' },
      });
      await this.persist(next);
      return true;
    });
  }

  async commitArbitration(
    request: AiSceneArbitrationRequest,
    responseInput: unknown,
  ): Promise<Act3WorldRuntimeView> {
    return this.enqueue(async () => {
      try {
        parseAiSceneArbitrationResponse(responseInput);
        const next = commitAct3SceneArbitration(this.state(), request, responseInput);
        await this.persist(next);
        return this.snapshot();
      } catch (error) {
        await this.persist(pauseWorld(this.state(), 'invalid_arbitration'));
        throw error;
      }
    });
  }

  nextInteractionStep(requestId: string): Act3WorldStep {
    const state = this.state();
    const interaction = state.activeInteraction;
    if (interaction === null) return { view: this.snapshot(), request: null };
    if (interaction.stage === 'awaiting_arbitration') {
      throw new Error('World interaction still requires arbitration');
    }
    const turn = nextInteractionTurn(state);
    if (turn !== null) {
      const trigger = state.eventLog.find((event) => event.eventId === interaction.triggerEventId);
      if (trigger === undefined) throw new Error('World interaction trigger is missing');
      return {
        view: this.snapshot(),
        request: buildAct3WorldEvolutionRequest(
          state,
          requestId,
          turn.actorId,
          turn.role === 'followup' ? undefined : trigger.beats.map((beat) => beat.text).join(' '),
        ),
      };
    }
    const actorId = sceneActionActorId(state);
    if (actorId === null) throw new Error('World scene has no authorized action owner');
    return {
      view: this.snapshot(),
      request: buildAct3WorldEvolutionRequest(state, requestId, actorId),
    };
  }

  async tick(elapsedMs: number, requestId: string): Promise<Act3WorldStep> {
    return this.enqueue(async () => {
      if (this.state().activeInteraction !== null) {
        throw new Error('The active scene beat must finish before autonomous scheduling');
      }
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
      if (this.state().activeInteraction !== null) {
        throw new Error('The active scene beat must finish before continuing');
      }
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
