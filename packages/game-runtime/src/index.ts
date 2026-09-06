export * from './memory-world-save-port';
export * from './world-runtime';
export * from './act3-projection';
export * from './world-types';
export * from './campaign-runtime';
export * from './campaign-projection';
export * from './campaign-minigame-projection';

import { Act3WorldRuntime, type Act3WorldRuntimeDependencies } from './world-runtime';
import { CampaignWorldRuntime, type CampaignWorldRuntimeDependencies } from './campaign-runtime';

export function createAct3WorldRuntime(
  dependencies: Act3WorldRuntimeDependencies,
): Act3WorldRuntime {
  return new Act3WorldRuntime(dependencies);
}

export function createCampaignWorldRuntime(dependencies: CampaignWorldRuntimeDependencies) {
  return new CampaignWorldRuntime(dependencies);
}
