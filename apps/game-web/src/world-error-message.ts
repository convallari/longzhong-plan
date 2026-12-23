import { AiGatewayRequestError, type AiGatewayDiagnostic } from './ai/http-world-ai-port';
import { CampaignEvidenceRequestError } from './ai/http-campaign-action-evidence-port';
import { browserSaveMessage } from './storage/browser-save-error';

const MAX_LOCAL_DIAGNOSTIC_CHARS = 240;

export interface WorldCommitDiagnostic {
  readonly stage: 'local_commit';
  readonly repairAttempted: false;
  readonly initialIssue: string;
  readonly finalIssue?: never;
}

export type WorldResponseDiagnostic = AiGatewayDiagnostic | WorldCommitDiagnostic;

export class WorldCommitRejectedError extends Error {
  override readonly name = 'WorldCommitRejectedError';
  readonly diagnostic: WorldCommitDiagnostic;
  readonly source: unknown;

  constructor(source: unknown) {
    super('A validated AI response failed deterministic local commit');
    this.source = source;
    const issue = source instanceof Error ? source.message : String(source);
    this.diagnostic = {
      stage: 'local_commit',
      repairAttempted: false,
      initialIssue: issue.slice(0, MAX_LOCAL_DIAGNOSTIC_CHARS) || 'unknown local commit error',
    };
  }
}

export function worldResponseDiagnostic(error: unknown): WorldResponseDiagnostic | null {
  if (error instanceof AiGatewayRequestError) return error.diagnostic;
  if (error instanceof WorldCommitRejectedError) return error.diagnostic;
  return null;
}

export function safeWorldErrorMessage(error: unknown): string {
  if (error instanceof WorldCommitRejectedError) return safeWorldErrorMessage(error.source);
  const browserMessage = browserSaveMessage(error);
  if (browserMessage !== '发生了无法识别的本地错误，请重试。') return browserMessage;
  if (error instanceof RangeError)
    return '这份旧试玩记录与六幕战役 v7 不兼容。你可以保留或删除，系统不会迁移或补造经历。';
  if (
    error instanceof TypeError &&
    /(?:Failed to fetch|NetworkError|Load failed|fetch failed)/iu.test(error.message)
  ) {
    return '无法连接试玩站，请检查网络连接后再试。';
  }
  if (error instanceof CampaignEvidenceRequestError && error.code === 'invalid_provider_response') {
    return '人物回应已经保存，但本次职责记录没有通过来源检查；可以重新尝试这项记录。';
  }
  if (error instanceof AiGatewayRequestError) {
    if (error.code === 'provider_timeout' || error.code === 'request_timeout')
      return '等待模型回应超时，请重试这一步。';
    if (error.code === 'provider_quota_exhausted')
      return '试玩模型的可用额度已用完。请联系试玩发布者，等额度恢复后再试。';
    if (error.code === 'gateway_not_configured')
      return '试玩站还没有配好模型服务，请联系试玩发布者。';
    if (error.code === 'provider_rate_limited') return '当前使用模型的人较多，请稍等片刻再试。';
    if (error.code === 'provider_access_denied')
      return '试玩站没有获得模型调用权限，请联系试玩发布者检查授权。';
    if (error.code === 'invalid_provider_response')
      return '模型返回的内容不完整或与当前剧情冲突，请重试这一步。';
    if (error.diagnostic?.stage === 'provider_transport')
      return '试玩站无法连接模型服务，请稍后再试。';
    if (error.code === 'provider_unavailable' || error.status >= 500)
      return '模型服务暂时无法响应，请稍后再试。';
  }
  if (error instanceof Error) {
    if (
      error.message.includes('without a followup') ||
      error.message.includes('followup capacity') ||
      error.message.includes('cannot request this followup')
    )
      return '人物提出了需要当场回答的问题，但这次回应没有把回答顺序交代完整。已发生的内容都在；可以重新尝试这一步。';
    if (error.message.includes('action is not allowed'))
      return '这次回应试图做当前人物或当前现场不允许的事。';
    if (error.message.includes('hard action outcome'))
      return '这次回应只停在询问、等待或打算，没有明确写出本轮已经发生的可见结果。';
    if (error.message.includes('unavailable character'))
      return '这次回应让不在现场的人物参与了事件。';
    if (
      error.message.includes('continuity') ||
      error.message.includes('effect that was not allowed')
    )
      return '这次回应额外写入了当前对话没有真正形成的人物决定、约定或认知变化。';
  }
  return '现场没有顺利落定；刚才的话和已经发生的事都在，可以从这里再试。';
}
