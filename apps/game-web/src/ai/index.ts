import type { AppConfig } from '@longzhong/config';
import type { AiPort } from '@longzhong/contracts';
import type { WorldAiPort } from '@longzhong/contracts';

import { DisabledAiPort } from './disabled-ai-port';
import { HttpAiPort } from './http-ai-port';
import { MockAiPort } from './mock-ai-port';

export function createBrowserAiPort(config: AppConfig, fetcher: typeof fetch = fetch): AiPort {
  if (config.ai.mode === 'mock') return new MockAiPort();
  if (config.ai.mode === 'live') return new HttpAiPort(config.ai.gatewayUrl!, fetcher);
  return new DisabledAiPort();
}

export function createBrowserWorldAiPort(
  config: AppConfig,
  fetcher: typeof fetch = fetch,
): WorldAiPort {
  if (config.ai.mode === 'mock') return new MockAiPort();
  if (config.ai.mode === 'live') return new HttpAiPort(config.ai.gatewayUrl!, fetcher);
  return new DisabledAiPort();
}
