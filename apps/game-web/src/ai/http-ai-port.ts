import {
  assertAiDialogueResponseMatchesRequest,
  assertAiInteractionCandidateAllowed,
  parseAiDialogueStreamEvent,
  parseAiInteractionCandidateResponse,
  type AiDialogueRequest,
  type AiDialogueStreamEvent,
  type AiInteractionCandidateRequest,
  type AiInteractionCandidateResponse,
  type AiPort,
  type AiWorldEvolutionRequest,
  type AiWorldEvolutionResponse,
  type WorldAiPort,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
} from '@longzhong/contracts';

const MAX_STREAM_BYTES = 64 * 1024;
const MAX_JSON_BYTES = 16 * 1024;

async function checkedJson(response: Response): Promise<unknown> {
  if (!response.ok) throw new Error(`AI gateway request failed with status ${response.status}`);
  const text = await response.text();
  if (new TextEncoder().encode(text).byteLength > MAX_JSON_BYTES) {
    throw new RangeError('AI gateway JSON response is too large');
  }
  return JSON.parse(text);
}

function requestInit(body: unknown, signal?: AbortSignal): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
    credentials: 'omit',
    ...(signal === undefined ? {} : { signal }),
  };
}

function splitLines(buffer: string): { readonly lines: readonly string[]; readonly rest: string } {
  const parts = buffer.split('\n');
  return { lines: parts.slice(0, -1), rest: parts.at(-1) ?? '' };
}

export class HttpAiPort implements AiPort, WorldAiPort {
  constructor(
    private readonly gatewayUrl: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  async classifyInteraction(
    request: AiInteractionCandidateRequest,
    signal?: AbortSignal,
  ): Promise<AiInteractionCandidateResponse> {
    const response = await this.fetcher(
      `${this.gatewayUrl}/v1/ai/interaction`,
      requestInit(request, signal),
    );
    return assertAiInteractionCandidateAllowed(
      request,
      parseAiInteractionCandidateResponse(await checkedJson(response)),
    );
  }

  async *streamDialogue(
    request: AiDialogueRequest,
    signal?: AbortSignal,
  ): AsyncIterable<AiDialogueStreamEvent> {
    const response = await this.fetcher(
      `${this.gatewayUrl}/v1/ai/dialogue`,
      requestInit(request, signal),
    );
    if (!response.ok || response.body === null) {
      throw new Error(`AI gateway request failed with status ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let bytes = 0;
    let phase: 'initial' | 'started' | 'completed' = 'initial';
    let completed = false;
    let aggregate = '';
    const parseLine = (line: string): AiDialogueStreamEvent | null => {
      if (line.trim().length === 0) return null;
      const event = parseAiDialogueStreamEvent(JSON.parse(line));
      if (event.requestId !== request.requestId)
        throw new TypeError('AI stream requestId mismatch');
      if (event.type === 'start') {
        if (phase !== 'initial') throw new TypeError('AI stream has an invalid start event');
        phase = 'started';
      } else if (event.type === 'text_delta') {
        if (phase !== 'started') throw new TypeError('AI stream delta arrived outside the stream');
        aggregate += event.text;
        if (aggregate.length > request.maxCharacters) {
          throw new RangeError('AI stream exceeds request maxCharacters');
        }
      } else {
        if (phase !== 'started') throw new TypeError('AI stream completed before start');
        const validated = assertAiDialogueResponseMatchesRequest(request, event.response);
        if (aggregate !== validated.line.text) {
          throw new TypeError('AI stream deltas do not match the validated response');
        }
        phase = 'completed';
        completed = true;
      }
      return event;
    };
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > MAX_STREAM_BYTES) throw new RangeError('AI gateway stream is too large');
      buffer += decoder.decode(chunk.value, { stream: true });
      const split = splitLines(buffer);
      buffer = split.rest;
      for (const line of split.lines) {
        const event = parseLine(line);
        if (event !== null) yield event;
      }
    }
    buffer += decoder.decode();
    const finalEvent = parseLine(buffer);
    if (finalEvent !== null) yield finalEvent;
    if (!completed) throw new TypeError('AI gateway stream ended without completion');
  }

  async evolveWorld(
    request: AiWorldEvolutionRequest,
    signal?: AbortSignal,
  ): Promise<AiWorldEvolutionResponse> {
    const response = await this.fetcher(
      `${this.gatewayUrl}/v1/ai/world-evolution`,
      requestInit(request, signal),
    );
    return assertAiWorldEvolutionResponseMatchesRequest(
      request,
      parseAiWorldEvolutionResponse(await checkedJson(response)),
    );
  }
}
