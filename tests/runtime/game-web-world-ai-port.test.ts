import { describe, expect, it } from 'vitest';

import {
  AiGatewayRequestError,
  HttpWorldAiPort,
} from '../../apps/game-web/src/ai/http-world-ai-port';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

function requestFor(suffix: string) {
  return buildAct3WorldEvolutionRequest(
    createAct3WorldInitialState(),
    `request.world.${suffix}`,
    'liu-bei',
  );
}

function portReturning(status: number, error: Record<string, unknown>) {
  return new HttpWorldAiPort('https://gateway.example.test', async () =>
    Promise.resolve(
      new Response(JSON.stringify({ error }), {
        status,
        headers: { 'content-type': 'application/json' },
      }),
    ),
  );
}

describe('game-web AI transport errors', () => {
  it('preserves a gateway timeout code for player-facing recovery copy', async () => {
    const port = portReturning(504, {
      code: 'provider_timeout',
      message: 'The provider did not respond.',
    });

    await expect(port.evolveWorld(requestFor('transport-timeout'))).rejects.toMatchObject({
      name: 'AiGatewayRequestError',
      status: 504,
      code: 'provider_timeout',
    } satisfies Partial<AiGatewayRequestError>);
  });

  it('preserves a bounded gateway diagnostic for the development inspector', async () => {
    const diagnostic = {
      stage: 'contract_validation',
      repairAttempted: true,
      initialIssue: 'AI world action is not allowed',
      finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-24 items',
    } as const;
    const port = portReturning(502, {
      code: 'invalid_provider_response',
      message: 'The provider returned an invalid response.',
      diagnostic,
    });

    await expect(port.evolveWorld(requestFor('transport-diagnostic'))).rejects.toMatchObject({
      name: 'AiGatewayRequestError',
      status: 502,
      code: 'invalid_provider_response',
      diagnostic,
    } satisfies Partial<AiGatewayRequestError>);
  });

  it('accepts a safe upstream HTTP diagnostic for local development inspection', async () => {
    const diagnostic = {
      stage: 'provider_http',
      repairAttempted: false,
      initialIssue: 'Upstream HTTP status 400',
    } as const;
    const port = portReturning(502, {
      code: 'provider_unavailable',
      message: 'The provider is unavailable.',
      diagnostic,
    });

    await expect(port.evolveWorld(requestFor('transport-provider-http'))).rejects.toMatchObject({
      name: 'AiGatewayRequestError',
      code: 'provider_unavailable',
      diagnostic,
    } satisfies Partial<AiGatewayRequestError>);
  });
});
