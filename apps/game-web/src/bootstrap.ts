import type { AppConfig } from '@longzhong/config';

import { createBrowserAiPort, createBrowserWorldAiPort } from './ai';
import {
  Act3WorldController,
  GameWebController,
  createBrowserCommandId,
  createBrowserRequestId,
} from './controller';
import { createGameWebConfig } from './config';
import { BrowserSaveError } from './storage/browser-save-error';
import { LocalStorageSavePort } from './storage/local-storage-save-port';
import { LocalStorageWorldSavePort } from './storage/local-storage-world-save-port';
import { LocalStoragePresentationCursorPort } from './storage/local-storage-presentation-cursor-port';
import {
  acquireWriterSession,
  watchNamespaceStorage,
  type SessionLockManager,
  type WriterSession,
} from './storage/writer-session';

export interface GameWebResources {
  readonly config: AppConfig;
  readonly controller: GameWebController;
  /**
   * Present in production bootstraps. Optional here so embedders that still
   * construct the legacy v2 bootstrap contract can migrate without pretending
   * their old controller understands WorldState v3.
   */
  readonly worldController?: Act3WorldController;
  close(): Promise<void>;
}

export type GameWebBootstrapResult =
  | { readonly status: 'ready'; readonly resources: GameWebResources }
  | { readonly status: 'busy' | 'unsupported' };

function browserStorage(target: Window): Storage {
  try {
    return target.localStorage;
  } catch (error) {
    throw new BrowserSaveError('storage_unavailable', 'Browser storage is unavailable', {
      cause: error,
    });
  }
}

function lockManager(target: Window): SessionLockManager | undefined {
  return target.navigator.locks as unknown as SessionLockManager | undefined;
}

function resourceBundle(
  target: Window,
  config: AppConfig,
  storage: Storage,
  session: WriterSession,
  onExternalChange: () => void,
): GameWebResources {
  const port = new LocalStorageSavePort(storage, config.saveNamespace, () =>
    session.assertWritable(),
  );
  const cursorPort = new LocalStoragePresentationCursorPort(storage, config.saveNamespace, () =>
    session.assertWritable(),
  );
  const controller = new GameWebController(
    port,
    { nowMs: () => Date.now() },
    createBrowserCommandId,
    createBrowserRequestId,
    createBrowserAiPort(config, target.fetch.bind(target)),
    cursorPort,
  );
  const worldController = new Act3WorldController(
    new LocalStorageWorldSavePort(storage, config.saveNamespace, () => session.assertWritable()),
    { nowMs: () => Date.now() },
    createBrowserCommandId,
    createBrowserRequestId,
    createBrowserWorldAiPort(config, target.fetch.bind(target)),
  );
  const stopWatching = watchNamespaceStorage(target, storage, `${config.saveNamespace}:`, () => {
    session.invalidate();
    onExternalChange();
  });
  return {
    config,
    controller,
    worldController,
    async close() {
      stopWatching();
      await session.close();
    },
  };
}

export async function bootstrapGameWeb(
  target: Window,
  onExternalChange: () => void,
): Promise<GameWebBootstrapResult> {
  const config = createGameWebConfig();
  const acquired = await acquireWriterSession(
    lockManager(target),
    `${config.saveNamespace}:writer`,
  );
  if (acquired.status !== 'acquired') return acquired;
  try {
    const resources = resourceBundle(
      target,
      config,
      browserStorage(target),
      acquired.session,
      onExternalChange,
    );
    return { status: 'ready', resources };
  } catch (error) {
    await acquired.session.close();
    throw error;
  }
}
