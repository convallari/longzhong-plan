export * from './memory-world-save-port';
export * from './world-runtime';
export * from './world-types';

import { Act3WorldRuntime, type Act3WorldRuntimeDependencies } from './world-runtime';

export function createAct3WorldRuntime(
  dependencies: Act3WorldRuntimeDependencies,
): Act3WorldRuntime {
  return new Act3WorldRuntime(dependencies);
}
