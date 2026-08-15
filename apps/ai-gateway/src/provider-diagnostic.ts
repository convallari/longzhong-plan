import type { GatewayDiagnosticStage, GatewayProviderDiagnostic } from './types';

const MAX_DIAGNOSTIC_CHARS = 240;
const FALLBACK_ISSUE = 'Contract validation failed without a safe diagnostic';
const JSON_ISSUE = 'Provider response body was not complete JSON';

export function safeContractIssue(error: unknown): string {
  if (!(error instanceof Error)) return FALLBACK_ISSUE;
  const singleLine = error.message.replace(/[\r\n\t]+/gu, ' ').trim();
  if (singleLine.length === 0 || !/^[\x20-\x7e]+$/u.test(singleLine)) return FALLBACK_ISSUE;
  const redacted = singleLine.replace(/(contains unknown fields:).*/u, '$1 [field names redacted]');
  return redacted.slice(0, MAX_DIAGNOSTIC_CHARS);
}

export function contractDiagnostic(
  stage: GatewayDiagnosticStage,
  initialError: unknown,
  finalError?: unknown,
): GatewayProviderDiagnostic {
  return {
    stage,
    repairAttempted: finalError !== undefined,
    initialIssue: safeContractIssue(initialError),
    ...(finalError === undefined ? {} : { finalIssue: safeContractIssue(finalError) }),
  };
}

export function jsonDecodeDiagnostic(repaired: boolean): GatewayProviderDiagnostic {
  return {
    stage: 'json_decode',
    repairAttempted: repaired,
    initialIssue: JSON_ISSUE,
    ...(repaired ? { finalIssue: JSON_ISSUE } : {}),
  };
}

export function providerHttpDiagnostic(status: number): GatewayProviderDiagnostic {
  return {
    stage: 'provider_http',
    repairAttempted: false,
    initialIssue: `Upstream HTTP status ${status}`,
  };
}

export function providerTransportDiagnostic(): GatewayProviderDiagnostic {
  return {
    stage: 'provider_transport',
    repairAttempted: false,
    initialIssue: 'Provider network request failed',
  };
}
