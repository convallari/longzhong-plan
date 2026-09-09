import {
  WORLD_SAVE_CONTRACT_VERSION,
  parseWorldState,
  parseWorldSaveEnvelope,
  stableId,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
  type CampaignEvidenceAssessmentRequest,
  type CharacterId,
  type Clock,
  parseMiniGameLaunchRequest,
  type NarrativeSummaryRequest,
  type WorldSaveEnvelope,
  type WorldSavePort,
  type WorldPlayerInputKind,
  type WorldState,
} from '@longzhong/contracts';
import {
  CAMPAIGN_WORLD_CONTENT_VERSION,
  CAMPAIGN_AUTONOMOUS_DELAY_MS,
  SIX_ACT_WORLD_ADAPTERS,
  applyCampaignWorldProposal,
  advanceCampaignWorldClock,
  abandonCampaignMiniGame,
  applyCampaignPlayerResponseExpectation,
  buildActRecapRequest,
  buildCampaignBiographyRequest,
  buildCampaignEvidenceAssessmentRequest,
  buildCampaignSceneArbitrationRequest,
  buildCampaignWorldEvolutionRequest,
  completeCampaignMiniGame,
  commitActRecap,
  commitCampaignBiography,
  commitCampaignEvidenceAssessment,
  commitCampaignSceneArbitration,
  createCampaignWorldInitialState,
  enterNextCampaignAct,
  issueCampaignMiniGame,
  markActRecapFailed,
  markCampaignBiographyFailed,
  markCampaignMiniGameRunFailed,
  nextCampaignInteractionTurn,
  nextCampaignOpenSceneActor,
  normalizeCampaignActPresence,
  normalizePendingCampaignSettlementFacts,
  normalizeLegacyCampaignAutonomy,
  normalizeLegacyCampaignOpportunityProgress,
  pauseWorld,
  recordCampaignPlayerInactivity,
  recordCampaignPlayerInput,
  recoverInterruptedCampaignMiniGames,
  resetCampaignPlayerWaitForSceneChange,
  resumeWorld,
} from '@longzhong/game-domain';

import { projectCampaignWorldView } from './campaign-projection';
import type {
  CampaignWorldInteractionStep,
  CampaignWorldRuntimeView,
  CampaignWorldSaveSlotSummary,
  CampaignWorldStep,
} from './world-types';

export interface CampaignWorldRuntimeDependencies {
  readonly savePort: WorldSavePort;
  readonly clock: Clock;
}

function slotSummary(envelope: WorldSaveEnvelope): CampaignWorldSaveSlotSummary {
  return {
    slotId: envelope.slotId,
    updatedAtMs: envelope.updatedAtMs,
    sceneId: envelope.state.sceneId,
    compatible: envelope.contentVersion === CAMPAIGN_WORLD_CONTENT_VERSION,
    readable: true,
    paused: envelope.state.paused,
    completed: envelope.state.campaign.completionStatus === 'completed',
  };
}

export class CampaignWorldRuntime {
  private envelope: WorldSaveEnvelope | null = null;
  private queue: Promise<void> = Promise.resolve();

  constructor(private readonly dependencies: CampaignWorldRuntimeDependencies) {}

  snapshot(): CampaignWorldRuntimeView {
    return projectCampaignWorldView(this.state());
  }

  private state(): WorldState {
    if (this.envelope === null) throw new Error('Campaign world runtime has not loaded a save');
    return this.envelope.state;
  }

  async startNew(slotIdInput: unknown) {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      if ((await this.dependencies.savePort.read(slotId)) !== null)
        throw new Error('Save already exists');
      const now = this.dependencies.clock.nowMs();
      this.envelope = parseWorldSaveEnvelope({
        contractVersion: WORLD_SAVE_CONTRACT_VERSION,
        slotId,
        contentVersion: CAMPAIGN_WORLD_CONTENT_VERSION,
        createdAtMs: now,
        updatedAtMs: now,
        state: createCampaignWorldInitialState(),
      });
      await this.dependencies.savePort.write(this.envelope);
      return this.snapshot();
    });
  }

  async load(slotIdInput: unknown) {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      const envelope = await this.dependencies.savePort.read(slotId);
      if (envelope === null) throw new Error('Campaign save does not exist');
      if (envelope.contentVersion !== CAMPAIGN_WORLD_CONTENT_VERSION) {
        throw new RangeError('World save content version is incompatible');
      }
      const parsed = parseWorldSaveEnvelope(envelope);
      const normalizedState = normalizePendingCampaignSettlementFacts(
        recoverInterruptedCampaignMiniGames(
          normalizeCampaignActPresence(
            normalizeLegacyCampaignAutonomy(
              normalizeLegacyCampaignOpportunityProgress(parsed.state),
            ),
          ),
        ),
      );
      this.envelope =
        normalizedState === parsed.state
          ? parsed
          : parseWorldSaveEnvelope({ ...parsed, state: normalizedState });
      if (normalizedState !== parsed.state) await this.dependencies.savePort.write(this.envelope);
      return this.snapshot();
    });
  }

  async listSlots(): Promise<readonly CampaignWorldSaveSlotSummary[]> {
    const summaries = await Promise.all(
      (await this.dependencies.savePort.listSlots()).map(async (slotId) => {
        try {
          const envelope = await this.dependencies.savePort.read(slotId);
          return envelope === null ? null : slotSummary(envelope);
        } catch {
          return {
            slotId,
            updatedAtMs: null,
            sceneId: null,
            compatible: false,
            readable: false,
            paused: true,
            completed: false,
          } as const;
        }
      }),
    );
    return summaries.filter((item): item is CampaignWorldSaveSlotSummary => item !== null);
  }

  async deleteSlot(slotIdInput: unknown) {
    const slotId = stableId.saveSlot(slotIdInput);
    return this.enqueue(async () => {
      await this.dependencies.savePort.delete(slotId);
      if (this.envelope?.slotId === slotId) this.envelope = null;
    });
  }

  async settleAct() {
    return this.enqueue(async () => {
      await this.persist(SIX_ACT_WORLD_ADAPTERS.get(this.state().actId).complete(this.state()));
      return this.snapshot();
    });
  }

  /** Issue a run and return the exact request that an isolated host may receive. */
  async issueMiniGame(requestInput: unknown) {
    return this.enqueue(async () => {
      const request = parseMiniGameLaunchRequest(requestInput);
      const issued = issueCampaignMiniGame(this.state(), {
        runId: request.runId,
        scenarioId: request.scenarioId,
        difficultyPresetId: request.difficultyPresetId,
        seed: request.seed,
      });
      if (issued.run.minigameId !== request.minigameId) {
        throw new TypeError('Mini-game launch request minigameId does not match its scenario');
      }
      await this.persist(issued.state);
      return { view: this.snapshot(), request };
    });
  }

  /** Commit only a validated mini-game result; this path never schedules an AI request. */
  async completeMiniGame(resultInput: unknown) {
    return this.enqueue(async () => {
      const committed = completeCampaignMiniGame(this.state(), resultInput);
      await this.persist(committed.state);
      return { view: this.snapshot(), settlement: committed.settlement };
    });
  }

  async abandonMiniGame(runId: string) {
    return this.enqueue(async () => {
      const abandoned = abandonCampaignMiniGame(this.state(), runId);
      await this.persist(abandoned.state);
      return { view: this.snapshot(), settlement: abandoned.settlement };
    });
  }

  async stopMiniGame(runId: string, status: 'cancelled' | 'technical_failed') {
    return this.enqueue(async () => {
      await this.persist(markCampaignMiniGameRunFailed(this.state(), runId, status));
      return this.snapshot();
    });
  }

  evidenceRequest(requestId: string, interactionId: string): CampaignEvidenceAssessmentRequest {
    const state = this.state();
    const hook = SIX_ACT_WORLD_ADAPTERS.get(state.actId).currentHook(state);
    const repairOfRequestId =
      hook?.isRemediation === true
        ? [...state.campaign.actionEvidence].reverse().find((item) => item.remediationNeeded) ===
          undefined
          ? null
          : ([...state.campaign.actionResolutions]
              .reverse()
              .find(
                (resolution) =>
                  resolution.evidenceId ===
                  [...state.campaign.actionEvidence]
                    .reverse()
                    .find((item) => item.remediationNeeded)?.evidenceId,
              )?.requestId ?? null)
        : null;
    return buildCampaignEvidenceAssessmentRequest(
      state,
      requestId,
      interactionId,
      repairOfRequestId,
    );
  }

  async commitEvidence(request: CampaignEvidenceAssessmentRequest, response: unknown) {
    return this.enqueue(async () => {
      try {
        const state = this.state();
        const assessed = commitCampaignEvidenceAssessment(state, request, response);
        const next = SIX_ACT_WORLD_ADAPTERS.get(state.actId).advanceAfterSceneAction(assessed);
        await this.persist(resetCampaignPlayerWaitForSceneChange(state, next));
        return this.snapshot();
      } catch (error) {
        await this.persist(pauseWorld(this.state(), 'invalid_proposal'));
        throw error;
      }
    });
  }

  recapRequest(actId: string = this.state().actId): NarrativeSummaryRequest {
    return buildActRecapRequest(this.state(), actId);
  }

  async commitRecap(request: NarrativeSummaryRequest, response: unknown) {
    return this.enqueue(async () => {
      await this.persist(commitActRecap(this.state(), request, response));
      return this.snapshot();
    });
  }

  async failRecap(actId: string = this.state().actId) {
    return this.enqueue(async () => {
      await this.persist(markActRecapFailed(this.state(), actId));
      return this.snapshot();
    });
  }

  async enterNextAct() {
    return this.enqueue(async () => {
      await this.persist(enterNextCampaignAct(this.state()));
      return this.snapshot();
    });
  }

  biographyRequest() {
    return buildCampaignBiographyRequest(this.state());
  }

  async commitBiography(request: NarrativeSummaryRequest, response: unknown) {
    return this.enqueue(async () => {
      await this.persist(commitCampaignBiography(this.state(), request, response));
      return this.snapshot();
    });
  }

  async failBiography() {
    return this.enqueue(async () => {
      await this.persist(markCampaignBiographyFailed(this.state()));
      return this.snapshot();
    });
  }

  requestFor(actorId: CharacterId | string, requestId: string, playerInput?: string) {
    return buildCampaignWorldEvolutionRequest(this.state(), requestId, actorId, playerInput);
  }

  async submitPlayerInput(
    commandId: string,
    playerText: string,
    requestId: string,
    inputKind: WorldPlayerInputKind = 'player_utterance',
  ): Promise<CampaignWorldInteractionStep> {
    return this.enqueue(async () => {
      const state = this.state();
      const next = recordCampaignPlayerInput(state, commandId, playerText, inputKind);
      await this.persist(next);
      return {
        view: this.snapshot(),
        arbitrationRequest: buildCampaignSceneArbitrationRequest(next, requestId),
      };
    });
  }

  arbitrationFor(requestId: string) {
    return buildCampaignSceneArbitrationRequest(this.state(), requestId);
  }

  async reconsiderSilentInteractionForRetry() {
    return this.enqueue(async () => {
      const state = this.state();
      const interaction = state.activeInteraction;
      if (
        interaction === null ||
        interaction.stage === 'awaiting_arbitration' ||
        (interaction.stage === 'awaiting_reactions' && nextCampaignInteractionTurn(state) !== null)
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

  async tick(elapsedMs: number, requestId: string): Promise<CampaignWorldStep> {
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0)
      throw new RangeError('Campaign tick elapsed time is invalid');
    return this.enqueue(async () => {
      const state = this.state();
      const pendingPlayerResponse = state.campaign.pendingPlayerResponse;
      const advanced = advanceCampaignWorldClock(state, elapsedMs);
      const next =
        elapsedMs >= CAMPAIGN_AUTONOMOUS_DELAY_MS
          ? recordCampaignPlayerInactivity(advanced)
          : advanced;
      if (next !== state) await this.persist(next);
      const requestedActor =
        pendingPlayerResponse === null
          ? undefined
          : next.characterStates.find(
              (character) =>
                character.characterId === pendingPlayerResponse.requestedByCharacterId &&
                character.present &&
                character.locationId === next.playerState.locationId,
            );
      const actorId = requestedActor?.characterId ?? nextCampaignOpenSceneActor(next);
      if (actorId === null) return { view: this.snapshot(), request: null };
      const actor = next.characterStates.find((character) => character.characterId === actorId)!;
      if (next.simulationTimeMs < actor.nextDecisionAtMs) {
        return { view: this.snapshot(), request: null };
      }
      return {
        view: this.snapshot(),
        request: buildCampaignWorldEvolutionRequest(next, requestId, actorId),
      };
    });
  }

  async openAct(requestId: string): Promise<CampaignWorldStep> {
    return this.enqueue(async () => {
      const state = this.state();
      const alreadyOpened = state.eventLog.some(
        (event) => event.sceneContext?.actId === state.actId,
      );
      if (alreadyOpened || state.paused || state.activeInteraction !== null) {
        return { view: this.snapshot(), request: null };
      }
      const actorId = nextCampaignOpenSceneActor(state);
      if (actorId === null) return { view: this.snapshot(), request: null };
      return {
        view: this.snapshot(),
        request: this.requestFor(actorId, requestId),
      };
    });
  }

  async commitArbitration(request: AiSceneArbitrationRequest, response: unknown) {
    return this.enqueue(async () => {
      try {
        const state = this.state();
        const next = commitCampaignSceneArbitration(state, request, response);
        await this.persist(next);
        return this.snapshot();
      } catch (error) {
        await this.persist(pauseWorld(this.state(), 'invalid_arbitration'));
        throw error;
      }
    });
  }

  nextInteractionStep(requestId: string): CampaignWorldStep {
    const state = this.state();
    if (state.activeInteraction?.stage === 'awaiting_arbitration') {
      throw new Error('World interaction still requires arbitration');
    }
    const sceneActorId = nextCampaignInteractionTurn(state)?.actorId ?? null;
    if (sceneActorId === null) return { view: this.snapshot(), request: null };
    const turn = state.activeInteraction?.plannedTurns.find(
      (item) => item.actorId === sceneActorId,
    );
    const trigger = state.eventLog.find(
      (event) => event.eventId === state.activeInteraction?.triggerEventId,
    );
    if (turn !== undefined && trigger === undefined) {
      throw new Error('World interaction trigger is missing');
    }
    return {
      view: this.snapshot(),
      request: this.requestFor(
        sceneActorId,
        requestId,
        turn?.role === 'followup' || turn?.role === 'scene_lead'
          ? undefined
          : trigger?.beats.map((beat) => beat.text).join(' '),
      ),
    };
  }

  async commitEvolution(
    request: AiWorldEvolutionRequest,
    response: Parameters<typeof applyCampaignWorldProposal>[2],
  ) {
    return this.enqueue(async () => {
      try {
        const state = this.state();
        let next = applyCampaignWorldProposal(state, request, response);
        next = applyCampaignPlayerResponseExpectation(state, next, response);
        next = SIX_ACT_WORLD_ADAPTERS.get(state.actId).advanceAfterSceneAction(next);
        next = resetCampaignPlayerWaitForSceneChange(state, next);
        await this.persist(next);
        return this.snapshot();
      } catch (error) {
        await this.persist(pauseWorld(this.state(), 'invalid_proposal'));
        throw error;
      }
    });
  }

  async pauseForAiFailure() {
    return this.enqueue(async () => {
      await this.persist(pauseWorld(this.state(), 'ai_failure'));
      return this.snapshot();
    });
  }

  async pause() {
    return this.enqueue(async () => {
      await this.persist(pauseWorld(this.state(), 'player'));
      return this.snapshot();
    });
  }

  async resume() {
    return this.enqueue(async () => {
      await this.persist(resumeWorld(this.state()));
      return this.snapshot();
    });
  }

  private async persist(state: WorldState) {
    if (this.envelope === null) throw new Error('Campaign world runtime has not loaded a save');
    const updatedAtMs = Math.max(this.dependencies.clock.nowMs(), this.envelope.updatedAtMs + 1);
    this.envelope = parseWorldSaveEnvelope({ ...this.envelope, updatedAtMs, state });
    await this.dependencies.savePort.write(this.envelope);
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
