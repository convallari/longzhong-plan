import { HttpWorldAiPort } from '../apps/game-web/src/ai/http-world-ai-port';
import { Act3WorldController } from '../apps/game-web/src/controller';
import { stableId, type WorldAiPort } from '../packages/contracts/src/index';
import { MemoryWorldSavePort, type Act3WorldRuntimeView } from '../packages/game-runtime/src/index';
import { readLocalAiConfig, resolveLocalAiConfigPath } from './local-ai-config';

let sequence = 0;

function controller(label: string, aiPort: WorldAiPort): Act3WorldController {
  return new Act3WorldController(
    new MemoryWorldSavePort(),
    { nowMs: () => Date.now() },
    () => stableId.command(`command.live-acceptance.${label}.${++sequence}`),
    () => stableId.request(`request.live-acceptance.${label}.${++sequence}`),
    aiPort,
  );
}

function printVisibleEvents(label: string, view: Act3WorldRuntimeView): void {
  process.stdout.write(
    `\n[${label}] ${view.scenePresentation.title}｜${view.scenePresentation.objectiveLabel}\n`,
  );
  for (const event of view.events) {
    process.stdout.write(
      `${event.actorName}：${event.beats.map((beat) => `[${beat.kind}]${beat.text}`).join(' / ')}\n`,
    );
  }
  process.stdout.write(
    `结果：paused=${String(view.paused)}, completed=${String(view.completed)}, revision=${view.revision}\n`,
  );
}

async function runPlayerScenario(
  label: string,
  playerText: string,
  aiPort: WorldAiPort,
): Promise<void> {
  const world = controller(label, aiPort);
  await world.startNew(stableId.saveSlot(`slot.live-acceptance.${label}`));
  const step = await world.recordPlayerInput(playerText);
  const view = await world.runInteraction(step.arbitrationRequest);
  printVisibleEvents(label, view);
}

async function runOriginalSequence(aiPort: WorldAiPort): Promise<void> {
  const world = controller('original', aiPort);
  await world.startNew(stableId.saveSlot('slot.live-acceptance.original'));
  let view: Act3WorldRuntimeView | null = null;
  for (let beat = 0; beat < 5; beat += 1) {
    view = (await world.continueScene()).view;
  }
  if (view === null) throw new Error('Original sequence produced no visible state');
  printVisibleEvents('original-sequence', view);
}

async function main(): Promise<void> {
  const config = await readLocalAiConfig(resolveLocalAiConfigPath(undefined));
  const port = config.gatewayPort ?? 8787;
  const aiPort = new HttpWorldAiPort(`http://127.0.0.1:${port}`);
  await runPlayerScenario('insult', '刘备，你这般低声下气，算什么英雄！', aiPort);
  await runPlayerScenario('question', '主公，我们何时启程去隆中？', aiPort);
  await runPlayerScenario('smalltalk', '今日风倒不小。', aiPort);
  await runOriginalSequence(aiPort);
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.message : 'Live AI acceptance failed'}\n`);
  process.exitCode = 1;
});
