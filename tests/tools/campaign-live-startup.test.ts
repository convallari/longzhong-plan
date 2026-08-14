import { describe, expect, it, vi } from 'vitest';

import {
  campaignLiveEndpoints,
  chooseGatewayPort,
  validCampaignLivePort,
} from '../../tools/run-campaign-live';

describe('six-act live startup', () => {
  it('keeps the browser origin stable while using the selected gateway', () => {
    expect(campaignLiveEndpoints(8788, 5173)).toEqual({
      gatewayPort: 8788,
      gatewayUrl: 'http://127.0.0.1:8788',
      origin: 'http://127.0.0.1:5173',
      webPort: 5173,
    });
  });

  it('moves off an occupied default gateway port without changing the web port', async () => {
    const available = vi.fn(async (port: number) => port === 8789);

    await expect(chooseGatewayPort(8787, false, available)).resolves.toBe(8789);
    expect(available.mock.calls).toEqual([[8787], [8788], [8789]]);
  });

  it('does not silently replace an explicitly requested gateway port', async () => {
    const available = vi.fn(async () => false);

    await expect(chooseGatewayPort(9000, true, available)).rejects.toThrow(
      'AI 网关端口 9000 已被占用',
    );
    expect(available).toHaveBeenCalledTimes(1);
  });

  it.each([0, 65_536, 1.5, 'invalid'])('rejects invalid port %s', (port) => {
    expect(() => validCampaignLivePort(port, 'gatewayPort')).toThrow('gatewayPort is invalid');
  });
});
