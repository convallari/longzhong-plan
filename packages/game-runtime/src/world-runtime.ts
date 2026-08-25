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
  type WorldSaveEnvelope,
  type WorldSavePort,
  type WorldPlayerInputKind,
  type WorldState,
} from '@longzhong/contracts';
import {
  ACT3_WORLD_CONTENT_VERSION,
  createAct3WorldInitialState,
  advanceWorldToNextOpportunity,
  advanceWorldClock,
  applyAct3WorldProposal,
  buildAct3WorldEvolutionRequest,
  buildAct3SceneArbitrationRequest,
  commitAct3SceneArbitration,
  nextAct3WorldOpportunity,
  nextInteractionTurn,
  pauseWorld,
  recordPlayerWorldInput,
  resumeWorld,
  sceneActionActorId,
  upgradeAct3WorldContent,
} from '@longzhong/game-domain';

import type {
  Act3WorldRuntimeView,
  Act3WorldSaveSlotSummary,
  Act3WorldStep,
  Act3WorldInteractionStep,
} from './world-types';
import { projectAct3WorldView } from './act3-projection';
import { listAct3WorldSaveSlots } from './world-save-directory';

export interface Act3WorldRuntimeDependencies {
  readonly savePort: WorldSavePort;
  readonly clock: Clock;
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
    inputKind: WorldPlayerInputKind = 'player_utterance',
  ): Promise<Act3WorldInteractionStep> {
    return this.enqueue(async () => {
      const next = recordPlayerWorldInput(this.state(), commandId, playerText, inputKind);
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
