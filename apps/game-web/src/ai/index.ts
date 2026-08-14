import type { AppConfig } from '@longzhong/config';
import type { CampaignActionEvidencePort, WorldAiPort } from '@longzhong/contracts';

import { HttpWorldAiPort } from './http-world-ai-port';
import { UnavailableWorldAiPort } from './unavailable-world-ai-port';
import {
  HttpNarrativeSummaryPort,
  UnavailableNarrativeSummaryPort,
} from './http-narrative-summary-port';
import type { NarrativeSummaryPort } from '@longzhong/contracts';
import {
  HttpCampaignActionEvidencePort,
  UnavailableCampaignActionEvidencePort,
} from './http-campaign-action-evidence-port';

export function createBrowserWorldAiPort(
  config: AppConfig,
  fetcher: typeof fetch = fetch,
): WorldAiPort {
  if (config.ai.mode === 'live') return new HttpWorldAiPort(config.ai.gatewayUrl!, fetcher);
  return new UnavailableWorldAiPort();
}

export function createBrowserNarrativeSummaryPort(
  config: AppConfig,
  fetcher: typeof fetch = fetch,
): NarrativeSummaryPort {
  if (config.ai.mode === 'live') {
    return new HttpNarrativeSummaryPort(config.ai.gatewayUrl!, fetcher);
  }
  return new UnavailableNarrativeSummaryPort();
}

export function createBrowserCampaignActionEvidencePort(
  config: AppConfig,
  fetcher: typeof fetch = fetch,
): CampaignActionEvidencePort {
  if (config.ai.mode === 'live') {
    return new HttpCampaignActionEvidencePort(config.ai.gatewayUrl!, fetcher);
  }
  return new UnavailableCampaignActionEvidencePort();
}
