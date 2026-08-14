import type { AppConfig } from '@longzhong/config';

import {
  createBrowserCampaignActionEvidencePort,
  createBrowserNarrativeSummaryPort,
  createBrowserWorldAiPort,
} from './ai';
import { BrowserCampaignAudioPort, CampaignAudioSettingsStore } from './audio';
import type { NarrativeSummaryPort } from '@longzhong/contracts';
import {
  CampaignWorldController,
  createBrowserCommandId,
  createBrowserRequestId,
} from './controller';
import { createGameWebConfig } from './config';
import { BrowserSaveError } from './storage/browser-save-error';
import { LocalStorageLegacySavePort } from './storage/local-storage-legacy-save-port';
import { LocalStorageWorldSavePort } from './storage/local-storage-world-save-port';
import {
  acquireWriterSession,
  watchNamespaceStorage,
  type SessionLockManager,
  type WriterSession,
} from './storage/writer-session';

export interface GameWebResources {
  readonly config: AppConfig;
  readonly worldController: Pick<
    CampaignWorldController,
    | 'settleAct'
    | 'retryRecap'
    | 'enterNextAct'
    | 'generateBiography'
    | 'listSlots'
    | 'listIncompatibleSlots'
    | 'deleteIncompatibleSlot'
    | 'startNew'
    | 'load'
    | 'deleteSlot'
    | 'snapshot'
    | 'pause'
    | 'resume'
    | 'recordPlayerInput'
    | 'runInteraction'
    | 'tick'
    | 'continueScene'
    | 'retryEvolution'
  >;
  readonly legacySavePort: LocalStorageLegacySavePort;
  readonly narrativeSummaryPort: NarrativeSummaryPort;
  readonly audioPort: BrowserCampaignAudioPort;
  readonly audioSettingsStore: CampaignAudioSettingsStore;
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
  const audioSettingsStore = new CampaignAudioSettingsStore(storage);
  const audioPort = new BrowserCampaignAudioPort({ settings: () => audioSettingsStore.read() });
  const narrativeSummaryPort = createBrowserNarrativeSummaryPort(config, target.fetch.bind(target));
  const worldController = new CampaignWorldController(
    new LocalStorageWorldSavePort(storage, config.saveNamespace, () => session.assertWritable()),
    { nowMs: () => Date.now() },
    createBrowserCommandId,
    createBrowserRequestId,
    createBrowserWorldAiPort(config, target.fetch.bind(target)),
    narrativeSummaryPort,
    createBrowserCampaignActionEvidencePort(config, target.fetch.bind(target)),
  );
  const stopWatching = watchNamespaceStorage(target, storage, `${config.saveNamespace}:`, () => {
    session.invalidate();
    onExternalChange();
  });
  return {
    config,
    worldController,
    legacySavePort: new LocalStorageLegacySavePort(storage, config.saveNamespace, () =>
      session.assertWritable(),
    ),
    narrativeSummaryPort,
    audioPort,
    audioSettingsStore,
    async close() {
      audioPort.stopAll();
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
