import {
  AI_SCENE_ARBITRATION_CONTRACT_VERSION,
  AI_WORLD_EVOLUTION_CONTRACT_VERSION,
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  NARRATIVE_SUMMARY_CONTRACT_VERSION,
  assertAiWorldEvolutionResponseMatchesRequest,
  parseAiWorldEvolutionResponse,
  type AiSceneArbitrationRequest,
  type AiWorldEvolutionRequest,
  type CampaignEvidenceAssessmentRequest,
  type NarrativeSummaryRequest,
} from '../packages/contracts/src/index';
import { createAiGatewayHandler, createAiGatewayHttpServer } from '../apps/ai-gateway/src/index';
import { ProviderFailure } from '../apps/ai-gateway/src/provider-failure';

/**
 * Explicit browser-test double. Production code never imports this tool: it keeps all campaign
 * settlement in the deterministic domain and only supplies an open, non-settling AI reaction.
 */

function argument(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index < 0 ? undefined : process.argv[index + 1];
}

function positivePort(input: string): number {
  const value = Number(input);
  if (!Number.isInteger(value) || value < 1 || value > 65_535) {
    throw new RangeError('Campaign E2E gateway port must be an integer between 1 and 65535');
  }
  return value;
}

function prose(length: number): string {
  const base =
    '无名亲卫随刘备军中守其职分，只据亲见复命；得失、补救与代价皆照实记下，不夺谋臣名将之功。';
  return base.repeat(Math.ceil(length / base.length)).slice(0, length - 1) + '。';
}

function arbitrationResponse(request: AiSceneArbitrationRequest) {
  const candidate =
    request.candidates.find((item) => item.explicitlyAddressed && !item.alreadyResponded) ??
    request.candidates.find((item) => item.sceneLead && !item.alreadyResponded) ??
    request.candidates.find((item) => !item.alreadyResponded);
  return {
    contractVersion: AI_SCENE_ARBITRATION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    speechAct: 'statement' as const,
    responseNeed: candidate === undefined ? ('none' as const) : ('optional' as const),
    sceneContinuation: candidate === undefined ? ('continue' as const) : ('may' as const),
    continuationEventId: null,
    silenceReason: candidate === undefined ? ('no_available_actor_can_answer' as const) : null,
    turns:
      candidate === undefined
        ? []
        : [
            {
              actorId: candidate.characterId,
              role: 'primary' as const,
              reason: 'authority_duty' as const,
            },
          ],
  };
}

function shouldProgressAttractor(request: AiWorldEvolutionRequest) {
  return (
    request.playerInput === undefined &&
    request.mayAdvanceAttractor &&
    request.currentAttractor !== null
  );
}

function evolutionResponse(request: AiWorldEvolutionRequest) {
  const action =
    request.allowedActions.find(
      (candidate) => candidate.actionTag === 'world-action.campaign.respond-to-player',
    ) ??
    request.allowedActions.find(
      (candidate) =>
        candidate.completion === 'open' &&
        candidate.presentation === 'stage_direction' &&
        candidate.allowedLocationIds.length === 0 &&
        (candidate.establishCharacterIds?.length ?? 0) === 0 &&
        (candidate.requiredFollowupCharacterIds?.length ?? 0) === 0 &&
        (candidate.interactionObligationKind ?? null) === null,
    ) ??
    request.allowedActions[0];
  if (action === undefined) throw new ProviderFailure('invalid_response', 'No allowed action');
  const dialogue = action.presentation === 'dialogue';
  const followups = action.requiredFollowupCharacterIds ?? [];
  const resolvesObligation = request.interaction?.obligationId != null;
  const progressesAttractor = shouldProgressAttractor(request);
  return {
    contractVersion: AI_WORLD_EVOLUTION_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    actionTag: action.actionTag,
    beats: dialogue
      ? [
          {
            kind: 'dialogue' as const,
            phase: 'current_scene' as const,
            speakerId: request.actor.characterId,
            addressedCharacterIds:
              followups.length > 0
                ? followups
                : request.playerInput === undefined
                  ? []
                  : ['player'],
            text:
              request.actId === 'act3.two-visits'
                ? action.description
                : '他只确认听见亲卫当前的回报，仍把职责判断留给亲卫本人。',
          },
        ]
      : [
          {
            kind: 'stage_direction' as const,
            phase:
              action.allowedLocationIds.length > 0 || progressesAttractor
                ? ('action_result' as const)
                : ('current_scene' as const),
            text:
              request.actId === 'act3.two-visits'
                ? action.description
                : '人物仍守在当前职责现场，只察看眼前状况。',
          },
        ],
    establishedCharacterIds: action.establishCharacterIds ?? [],
    responseRequiredFromCharacterIds: followups,
    interactionObligationKind: action.interactionObligationKind ?? null,
    interactionObligationResolution: resolvesObligation
      ? request.interaction?.obligationKind === 'perform'
        ? ('accepted_by_action' as const)
        : ('answered' as const)
      : null,
    timeAdvanceMs: 1_000,
    evidence: [],
    beliefUpdates: [],
    knowledgeUpdates: [],
    intentionUpdates: [],
    commitmentUpdates: [],
    matterUpdates: [],
    relationshipAttitudeUpdate: null,
    emotionalState: request.actor.emotionalState,
    destinationLocationId: action.allowedLocationIds[0] ?? null,
    completedActionTag: action.completion === 'required' ? action.actionTag : null,
    progressionAttractorId: progressesAttractor ? request.currentAttractor?.attractorId : null,
    nextDecisionInMs: 45_000,
  };
}

function validatedEvolutionResponse(request: AiWorldEvolutionRequest) {
  const response = evolutionResponse(request);
  try {
    return assertAiWorldEvolutionResponseMatchesRequest(
      request,
      parseAiWorldEvolutionResponse(response),
    );
  } catch (error) {
    process.stderr.write(
      `Campaign E2E response rejected for ${request.actId}/${response.actionTag}: ${error instanceof Error ? error.message : String(error)}\n`,
    );
    throw new ProviderFailure('invalid_response');
  }
}

const port = positivePort(argument('--port') ?? process.env.LONGZHONG_E2E_GATEWAY_PORT ?? '8788');
const allowedOrigin =
  argument('--origin') ?? process.env.LONGZHONG_E2E_WEB_ORIGIN ?? 'http://127.0.0.1:4175';
const failRecapOnceForAct = process.env.LONGZHONG_E2E_FAIL_RECAP_ONCE_FOR_ACT?.trim() || null;
const failedRecaps = new Set<string>();

function summaryResponse(request: NarrativeSummaryRequest) {
  if (
    request.kind === 'act_recap' &&
    request.actId !== null &&
    request.actId === failRecapOnceForAct &&
    !failedRecaps.has(request.actId)
  ) {
    failedRecaps.add(request.actId);
    throw new ProviderFailure('unavailable', `Deliberate first recap failure for ${request.actId}`);
  }
  return {
    contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
    requestId: request.requestId,
    paragraphs: [
      {
        text: prose(request.kind === 'act_recap' ? 120 : 800),
        citedSourceIds: request.facts.map((fact) => fact.sourceId),
      },
    ],
  };
}

function evidenceResponse(request: CampaignEvidenceAssessmentRequest) {
  return {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    interactionId: request.interactionId,
    claims: [
      {
        category: 'observation' as const,
        level: 'reliable' as const,
        dutyRelevance: 'direct' as const,
        sourceEventIds: [request.subjectEventIds[0]!],
        rationale: '亲卫根据现场可复查的迹象作出可靠核验，行动没有越出当前职责边界。',
        remediationNeeded: false,
      },
    ],
    noClaimReason: null,
  };
}

const handler = createAiGatewayHandler({
  provider: {
    arbitrateScene: async (request) => arbitrationResponse(request),
    evolveWorld: async (request) => validatedEvolutionResponse(request),
    assessCampaignActionEvidence: async (request) => evidenceResponse(request),
    summarize: async (request) => summaryResponse(request),
  },
  clock: { nowMs: Date.now },
  allowedOrigins: [...new Set([allowedOrigin, 'http://127.0.0.1:4174'])],
  logSink: {
    write: (event) => {
      if (event.event === 'request_rejected') {
        process.stderr.write(
          `Campaign E2E gateway rejected ${event.route}: ${event.status} ${event.code}\n`,
        );
      }
    },
  },
});

const server = createAiGatewayHttpServer(handler);
server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Campaign E2E gateway listening at http://127.0.0.1:${port}\n`);
});

function close(): void {
  server.close(() => process.exit(0));
}

process.once('SIGINT', close);
process.once('SIGTERM', close);
