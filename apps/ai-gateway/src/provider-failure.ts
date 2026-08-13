export type ProviderFailureKind =
  'access_denied' | 'rate_limited' | 'invalid_response' | 'unavailable';

/**
 * Carries a bounded, non-sensitive failure category across the provider boundary.
 * The detail is intentionally never returned to the browser or written to gateway logs.
 */
export class ProviderFailure extends Error {
  override readonly name = 'ProviderFailure';

  constructor(
    readonly kind: ProviderFailureKind,
    detail?: string,
  ) {
    super(detail ?? kind);
  }
}
