import type { ContentMediaAspectRatio } from '@longzhong/chapter-content';

export type SceneLayoutMode = 'workbench' | 'establishing' | 'portrait' | 'reference';

export function sceneLayoutMode(input: {
  readonly mediaAspectRatio: ContentMediaAspectRatio | null;
  readonly freeText: boolean;
}): SceneLayoutMode {
  if (input.mediaAspectRatio === 'portrait-2-3') return 'portrait';
  if (input.mediaAspectRatio === 'inset-16-9') return 'reference';
  if (input.mediaAspectRatio === 'wide-10-3' && !input.freeText) return 'establishing';
  return 'workbench';
}
