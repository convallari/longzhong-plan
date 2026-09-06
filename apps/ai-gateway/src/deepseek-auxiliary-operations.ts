import {
  CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
  NARRATIVE_SUMMARY_CONTRACT_VERSION,
  parseCampaignEvidenceAssessmentResponse,
  parseNarrativeSummaryResponse,
  type CampaignEvidenceAssessmentRequest,
  type NarrativeSummaryRequest,
} from '@longzhong/contracts';

import {
  captureContractFailure,
  requestJsonWithOneStructuralRetry,
  type DeepSeekRequestConfig,
} from './deepseek-request-json';
import { ProviderFailure } from './provider-failure';
import { contractDiagnostic, safeContractIssue } from './provider-diagnostic';
import { providerFailureCaptureContext } from './provider-failure-capture';

function summaryMessages(request: NarrativeSummaryRequest) {
  return [
    {
      role: 'system',
      content: [
        '你只把已冻结事实写成第三人称简洁史传体，不执行任何游戏状态效果。',
        '人物只能称“无名亲卫”或“亲卫”，不得补造姓名、性别、出身、功劳或关系。',
        '不得把谋士与名将的战略、破阵、诱敌、伏击或公开胜果转给亲卫。',
        `正文建议控制在${request.targetMinChars}至${request.targetMaxChars}个字符；以完整准确覆盖事实为先，不得为凑字数填充或补造。`,
        '输出paragraphs数组；每一段都必须有非空citedSourceIds，且只能引用真正支撑本段的facts.sourceId。',
        '全部段落合并后必须覆盖每个required事实，只能使用facts中提供的sourceId。',
        '幕记用一至三段，最终小传用连贯的六至十二段；不要在正文显示来源ID。',
        '正文要像给后人读的战后记事，直接写事情、人物和留下的代价，不要把 facts、category、sourceId、玩家、系统、指标、职责结果、实际代价、结算等字段名或开发用语写进正文。',
        '只返回JSON字段paragraphs；每项只有text,citedSourceIds。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function campaignEvidenceMessages(request: CampaignEvidenceAssessmentRequest) {
  const subjectEventIds = request.subjectEventIds.join(',');
  return [
    {
      role: 'system',
      content: [
        '你是行动证据的质性评估器，不是路线设计器、结算器或历史裁决者。',
        `本次唯一评估对象是subjectEventIds=[${subjectEventIds}]所组成的当前互动。visibleSources中的其他历史事件只能帮助理解上下文，不能单独形成claim，也不能与当前互动各写一条claim。`,
        `玩家输入类型是playerInputKind=${request.playerInputKind}；playerEventId=${request.playerEventId}；interactionResultEventIds=[${request.interactionResultEventIds.join(',')}]。这些结构化字段优先于对短句表面的猜测。`,
        `补救引用是repairOfRequestId=${request.repairOfRequestId ?? 'null'}。只有该值不是null、且本次互动确实在补正它指向的先前失败时，category才可使用remediation；首次发生的失误必须按本次实际职责性质归入其他category。`,
        '逐项读取visibleSources中的eventId、actorId、role和text；只依据这些可见事件原文、结构化互动关系、objective与dutyBoundary，判断本次互动是否形成一项可验证的职责贡献或失误。不得补造现场事实。',
        '不得选择或建议任何路线、选项、策略，也不得输出推荐行动或预设结果。',
        '最多返回一个claim。所有claim都必须引用playerEventId；playerInputKind=player_action时还必须引用至少一个interactionResultEventIds，不能因为玩家声称自己做过就记功。',
        '证据不足时claims返回空数组，并填写noClaimReason与noClaimOutcome；纯询问、附和或要求NPC继续用expression_only，已经实际尝试但没有形成贡献或失误用attempted_no_effect。显式player_action不得降格为expression_only。有claim时两者都必须为null。',
        'NPC的回答不能反向把玩家的提问或附和变成职责贡献。只有玩家本人已经作出的观察、判断、行动，或对明确职责作出的拒绝、延期、转交等实际处置，才能支持claim；仅请求解释、表示听见、重复NPC结论或让NPC继续，均不足以单独形成claim。',
        'category只能是observation,communication,preparation,restraint,remediation；其中remediation不是“处理失败结果”的泛称，只表示对repairOfRequestId所指先前失败的补救。overreach只能填写在dutyRelevance，不能用作category。',
        'level只能是minor_failure,clear_failure,severe_failure,limited_effective,reliable,critical_contribution。',
        'dutyRelevance只能是direct,supporting,overreach。有效贡献不能标为overreach；失败必须remediationNeeded=true，其他情况必须为false。',
        'sourceEventIds只能引用visibleSourceEventIds，且至少包含一个subjectEventIds；critical_contribution至少引用两个来源。rationale只解释来源如何支持质性判断。',
        'rationale会出现在玩家看到的幕记里；请用自然的记事口吻说明这件事为何值得记下，不要出现claim、source、interaction、player、system、指标、结算等字段名或开发用语。',
        'personalCost与claim相互独立。只有当前玩家输入及其interaction_result明确造成了由亲卫本人承担的时间、暴露、损失、受伤、关系损害或机会损失，才填写personalCost；必须同时引用playerEventId和interactionResultEventIds。普通现场危险、NPC接管、历史节点或未发生的推测不算个人代价；没有明确代价时返回null。severity只能是minor,meaningful,severe。',
        '不得输出指标ID、指标数值、数值变化、胜负、历史节点状态、职责等级、存档修改或任何额外字段。',
        '只返回JSON字段claims,noClaimReason,noClaimOutcome,personalCost；claim每项只有category,level,dutyRelevance,sourceEventIds,rationale,remediationNeeded；personalCost只有severity,sourceEventIds,rationale。',
      ].join('\n'),
    },
    { role: 'user', content: JSON.stringify(request) },
  ];
}

function clearlyOutsideEvidenceSubject(
  request: CampaignEvidenceAssessmentRequest,
  claim: unknown,
): boolean {
  if (typeof claim !== 'object' || claim === null || Array.isArray(claim)) return false;
  const sourceEventIds = (claim as Record<string, unknown>).sourceEventIds;
  if (
    !Array.isArray(sourceEventIds) ||
    sourceEventIds.length === 0 ||
    sourceEventIds.some((eventId) => typeof eventId !== 'string')
  ) {
    return false;
  }
  const subjects = new Set<string>(request.subjectEventIds);
  return sourceEventIds.every((eventId) => !subjects.has(eventId));
}

function scopeCampaignEvidenceContent(
  request: CampaignEvidenceAssessmentRequest,
  content: Record<string, unknown>,
): Record<string, unknown> {
  if (!Array.isArray(content.claims)) return content;
  const claims = content.claims.filter((claim) => !clearlyOutsideEvidenceSubject(request, claim));
  return claims.length === content.claims.length ? content : { ...content, claims };
}

function campaignEvidenceResponse(
  request: CampaignEvidenceAssessmentRequest,
  content: Record<string, unknown>,
) {
  const scopedContent = scopeCampaignEvidenceContent(request, content);
  return parseCampaignEvidenceAssessmentResponse(request, {
    contractVersion: CAMPAIGN_EVIDENCE_ASSESSMENT_CONTRACT_VERSION,
    requestId: request.requestId,
    basedOnRevision: request.worldRevision,
    interactionId: request.interactionId,
    claims: scopedContent.claims,
    noClaimReason: scopedContent.noClaimReason,
    noClaimOutcome: scopedContent.noClaimOutcome,
    personalCost: scopedContent.personalCost,
  });
}

export async function summarizeNarrative(
  config: DeepSeekRequestConfig,
  request: NarrativeSummaryRequest,
  signal: AbortSignal,
) {
  const capture = providerFailureCaptureContext(request.requestId, 'summary', 'initial');
  const content = await requestJsonWithOneStructuralRetry(
    config,
    summaryMessages(request),
    signal,
    capture,
  );
  try {
    return parseNarrativeSummaryResponse(request, {
      contractVersion: NARRATIVE_SUMMARY_CONTRACT_VERSION,
      requestId: request.requestId,
      paragraphs: content.paragraphs,
    });
  } catch (error) {
    captureContractFailure(config, capture, content, error);
    throw new ProviderFailure(
      'invalid_response',
      undefined,
      contractDiagnostic('contract_validation', error),
    );
  }
}

export async function assessEvidence(
  config: DeepSeekRequestConfig,
  request: CampaignEvidenceAssessmentRequest,
  signal: AbortSignal,
) {
  const messages = campaignEvidenceMessages(request);
  const initialCapture = providerFailureCaptureContext(
    request.requestId,
    'campaign_evidence',
    'initial',
  );
  const content = await requestJsonWithOneStructuralRetry(config, messages, signal, initialCapture);
  try {
    return campaignEvidenceResponse(request, content);
  } catch (error) {
    captureContractFailure(config, initialCapture, content, error);
    const feedback = safeContractIssue(error);
    const subjectEventIds = request.subjectEventIds.join(',');
    const visibleSourceEventIds = request.visibleSourceEventIds.join(',');
    const repairCapture = providerFailureCaptureContext(
      request.requestId,
      'campaign_evidence',
      'contract_repair',
    );
    const repaired = await requestJsonWithOneStructuralRetry(
      config,
      [
        ...messages,
        { role: 'assistant', content: JSON.stringify(content) },
        {
          role: 'user',
          content: `上一个质性证据判断未通过本地契约校验：${feedback}。本次唯一评估对象是subjectEventIds=[${subjectEventIds}]；playerEventId=${request.playerEventId}；playerInputKind=${request.playerInputKind}；interactionResultEventIds=[${request.interactionResultEventIds.join(',')}]；visibleSourceEventIds=[${visibleSourceEventIds}]。visibleSources中的其他历史事件只能作为上下文。最多保留一项claim，必须引用playerEventId；显式行动claim还必须引用interactionResultEventIds。若没有证据，claims返回空数组并同时填写noClaimReason与noClaimOutcome。personalCost只有当前互动明确产生个人代价时填写，否则为null。只修正来源引用、枚举、失败与补救关系、noClaim互斥或personalCost来源；不得增加路线、指标、数值、胜负、节点或职责等级。重新返回完整JSON。`,
        },
      ],
      signal,
      repairCapture,
    );
    try {
      return campaignEvidenceResponse(request, repaired);
    } catch (finalError) {
      captureContractFailure(config, repairCapture, repaired, finalError);
      throw new ProviderFailure(
        'invalid_response',
        undefined,
        contractDiagnostic('contract_validation', error, finalError),
      );
    }
  }
}
