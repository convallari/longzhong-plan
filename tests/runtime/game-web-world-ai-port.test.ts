import { describe, expect, it } from 'vitest';

import {
  AiGatewayRequestError,
  HttpWorldAiPort,
} from '../../apps/game-web/src/ai/http-world-ai-port';
import {
  buildAct3WorldEvolutionRequest,
  createAct3WorldInitialState,
} from '../../packages/game-domain/src/index';

describe('game-web AI transport errors', () => {
  it('preserves a gateway timeout code for player-facing recovery copy', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.world.transport-timeout',
      'liu-bei',
    );
    const port = new HttpWorldAiPort('https://gateway.example.test', async () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: { code: 'provider_timeout', message: 'The provider did not respond.' },
          }),
          { status: 504, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    await expect(port.evolveWorld(request)).rejects.toMatchObject({
      name: 'AiGatewayRequestError',
      status: 504,
      code: 'provider_timeout',
    } satisfies Partial<AiGatewayRequestError>);
  });

  it('preserves a bounded gateway diagnostic for the development inspector', async () => {
    const request = buildAct3WorldEvolutionRequest(
      createAct3WorldInitialState(),
      'request.world.transport-diagnostic',
      'liu-bei',
    );
    const diagnostic = {
      stage: 'contract_validation',
      repairAttempted: true,
      initialIssue: 'AI world action is not allowed',
      finalIssue: 'AiWorldEvolutionResponse.beats must contain 1-8 items',
    } as const;
    const port = new HttpWorldAiPort('https://gateway.example.test', async () =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            error: {
              code: 'invalid_provider_response',
              message: 'The provider returned an invalid response.',
              diagnostic,
            },
          }),
          { status: 502, headers: { 'content-type': 'application/json' } },
        ),
      ),
    );

    await expect(port.evolveWorld(request)).rejects.toMatchObject({
      name: 'AiGatewayRequestError',
      status: 502,
      code: 'invalid_provider_response',
      diagnostic,
    } satisfies Partial<AiGatewayRequestError>);
  });
});
