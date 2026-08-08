import { BrowserSaveError } from './browser-save-error';

export interface SessionLockManager {
  request(
    name: string,
    options: { readonly mode: 'exclusive'; readonly ifAvailable: true },
    callback: (lock: object | null) => Promise<void>,
  ): Promise<void>;
}

export class WriterSession {
  private writable = true;

  constructor(
    private readonly releaseLock: () => void,
    private readonly completion: Promise<void>,
  ) {}

  assertWritable(): void {
    if (!this.writable) {
      throw new BrowserSaveError(
        'writer_lock_lost',
        'The browser save writer session is no longer active',
      );
    }
  }

  invalidate(): void {
    if (!this.writable) return;
    this.writable = false;
    this.releaseLock();
  }

  async close(): Promise<void> {
    this.invalidate();
    await this.completion;
  }
}

export type WriterSessionResult =
  | { readonly status: 'acquired'; readonly session: WriterSession }
  | { readonly status: 'busy' }
  | { readonly status: 'unsupported' };

export async function acquireWriterSession(
  manager: SessionLockManager | undefined,
  lockName: string,
): Promise<WriterSessionResult> {
  if (manager === undefined) return { status: 'unsupported' };
  let releaseLock!: () => void;
  const releaseGate = new Promise<void>((resolve) => {
    releaseLock = resolve;
  });
  let settleAcquisition!: (acquired: boolean) => void;
  let rejectAcquisition!: (error: unknown) => void;
  let acquisitionSettled = false;
  const acquisition = new Promise<boolean>((resolve, reject) => {
    settleAcquisition = resolve;
    rejectAcquisition = reject;
  });
  const completion = manager
    .request(lockName, { mode: 'exclusive', ifAvailable: true }, async (lock) => {
      acquisitionSettled = true;
      settleAcquisition(lock !== null);
      if (lock !== null) await releaseGate;
    })
    .catch((error: unknown) => {
      if (!acquisitionSettled) rejectAcquisition(error);
      throw error;
    });
  let acquired: boolean;
  try {
    acquired = await acquisition;
  } catch {
    await completion;
    throw new Error('The browser lock request failed');
  }
  if (!acquired) {
    await completion;
    return { status: 'busy' };
  }
  return {
    status: 'acquired',
    session: new WriterSession(releaseLock, completion),
  };
}

interface StorageChangeEventLike {
  readonly key: string | null;
  readonly storageArea: Storage | null;
}

export function isNamespaceStorageChange(
  event: StorageChangeEventLike,
  storage: Storage,
  keyPrefix: string,
): boolean {
  return event.storageArea === storage && (event.key === null || event.key.startsWith(keyPrefix));
}

export function watchNamespaceStorage(
  target: Window,
  storage: Storage,
  keyPrefix: string,
  onExternalChange: () => void,
): () => void {
  const listener = (event: StorageEvent) => {
    if (isNamespaceStorageChange(event, storage, keyPrefix)) onExternalChange();
  };
  target.addEventListener('storage', listener);
  return () => target.removeEventListener('storage', listener);
}
