import type { FirstSliceRuntimeOption, FirstSliceRuntimeView } from '@longzhong/game-runtime';

export function visiblePageTurns(pagination: FirstSliceRuntimeView['pagination']): {
  readonly show: boolean;
  readonly previous: boolean;
  readonly next: boolean;
} {
  return {
    show: pagination.count > 1 && (pagination.canPrevious || pagination.canNext),
    previous: pagination.canPrevious,
    next: pagination.canNext,
  };
}

export function shouldLeadWithFreeText(
  capability: 'available' | 'disabled',
  freeText: FirstSliceRuntimeView['interaction']['freeText'],
  options: readonly FirstSliceRuntimeOption[],
): boolean {
  return (
    capability === 'available' &&
    freeText !== null &&
    options.some((option) => option.kind !== 'continue')
  );
}
