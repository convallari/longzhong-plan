import type { GatewayProviderDiagnostic } from './types';

export type ProviderFailureKind =
  'access_denied' | 'rate_limited' | 'quota_exhausted' | 'invalid_response' | 'unavailable';

/**
 * Carries a bounded, non-sensitive failure category across the provider boundary.
 * `detail` is never exposed. Only the separately typed diagnostic may reach development logs.
 */
export class ProviderFailure extends Error {
  override readonly name = 'ProviderFailure';

  constructor(
    readonly kind: ProviderFailureKind,
    detail?: string,
    readonly diagnostic?: GatewayProviderDiagnostic,
  ) {
    super(detail ?? kind);
  }
}
