import type { AppConfig } from '@longzhong/config';
import type { WorldAiPort } from '@longzhong/contracts';

import { HttpWorldAiPort } from './http-world-ai-port';
import { UnavailableWorldAiPort } from './unavailable-world-ai-port';

export function createBrowserWorldAiPort(
  config: AppConfig,
  fetcher: typeof fetch = fetch,
): WorldAiPort {
  if (config.ai.mode === 'live') return new HttpWorldAiPort(config.ai.gatewayUrl!, fetcher);
  return new UnavailableWorldAiPort();
}
