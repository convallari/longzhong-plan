import {
  parseAiWorldEvolutionRequest,
  stableId,
  type Clock,
  type SaveSlotId,
  type WorldAiPort,
  type WorldSavePort,
} from '@longzhong/contracts';
import {
  createAct3WorldRuntime,
  type Act3WorldStep,
  type Act3WorldRuntimeView,
  type Act3WorldSaveSlotSummary,
} from '@longzhong/game-runtime';

export type CommandIdFactory = () => string;
export type RequestIdFactory = () => string;

export interface Act3WorldControllerResult {
  readonly view: Act3WorldRuntimeView;
  readonly evolved: boolean;
}

export class Act3WorldController {
  private readonly runtime;

  constructor(
    savePort: WorldSavePort,
    clock: Clock,
    private readonly commandId: CommandIdFactory,
    private readonly requestId: RequestIdFactory,
    private readonly aiPort: WorldAiPort,
  ) {
    this.runtime = createAct3WorldRuntime({ savePort, clock });
  }

  listSlots(): Promise<readonly Act3WorldSaveSlotSummary[]> {
    return this.runtime.listSlots();
  }

  startNew(slotId: SaveSlotId): Promise<Act3WorldRuntimeView> {
    return this.runtime.startNew(slotId);
  }

  load(slotId: SaveSlotId): Promise<Act3WorldRuntimeView> {
    return this.runtime.load(slotId);
  }

  deleteSlot(slotId: SaveSlotId): Promise<void> {
    return this.runtime.deleteSlot(slotId);
  }

  snapshot(): Act3WorldRuntimeView {
    return this.runtime.snapshot();
  }

  pause(): Promise<Act3WorldRuntimeView> {
    return this.runtime.pause();
  }

  resume(): Promise<Act3WorldRuntimeView> {
    return this.runtime.resume();
  }

  recordPlayerInput(playerText: string): Promise<Act3WorldStep> {
    return this.runtime.submitPlayerInput(this.commandId(), playerText, this.requestId());
  }

  evolve(
    request: NonNullable<Act3WorldStep['request']>,
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    return this.evolveWithRepair(request, signal);
  }

  async tick(elapsedMs: number, signal?: AbortSignal): Promise<Act3WorldControllerResult> {
    const step = await this.runtime.tick(elapsedMs, this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveWithRepair(step.request, signal), evolved: true };
  }

  async continueScene(signal?: AbortSignal): Promise<Act3WorldControllerResult> {
    const step = await this.runtime.continueScene(this.requestId());
    if (step.request === null) return { view: step.view, evolved: false };
    return { view: await this.evolveWithRepair(step.request, signal), evolved: true };
  }

  async retryEvolution(signal?: AbortSignal): Promise<Act3WorldRuntimeView> {
    await this.runtime.resume();
    const step = await this.runtime.tick(0, this.requestId());
    if (step.request === null) return step.view;
    return this.evolveWithRepair(step.request, signal);
  }

  private async evolveWithRepair(
    initialRequest: Parameters<WorldAiPort['evolveWorld']>[0],
    signal?: AbortSignal,
  ): Promise<Act3WorldRuntimeView> {
    let request = initialRequest;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await this.aiPort.evolveWorld(request, signal);
        return await this.runtime.commitEvolution(request, response);
      } catch (error) {
        if (signal?.aborted) throw error;
        if (attempt === 1) {
          await this.runtime.pauseForAiFailure();
          throw error;
        }
        await this.runtime.resume();
        const replacement = this.runtime.requestFor(
          request.actor.characterId,
          this.requestId(),
          request.playerInput,
        );
        const feedback =
          error instanceof Error ? error.message.slice(0, 240) : 'unknown local validation error';
        request = parseAiWorldEvolutionRequest({
          ...replacement,
          constraints: [...replacement.constraints, `上一个提案未通过本地验证：${feedback}`],
          repairOfRequestId: request.requestId,
        });
      }
    }
    throw new Error('World evolution retry exhausted');
  }
}

export function createBrowserCommandId(): string {
  return stableId.command(`command.game-web.${crypto.randomUUID()}`);
}

export function createBrowserRequestId(): string {
  return stableId.request(`request.game-web.${crypto.randomUUID()}`);
}

export function createBrowserWorldSlotId(nowMs: number): SaveSlotId {
  return stableId.saveSlot(`slot.world-act3.${nowMs.toString(36)}`);
}
