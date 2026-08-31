import type { CampaignAudioCue } from './audio';

export const ACT_TRANSITION_DURATION_MS = 5_000;

export interface ActTransitionCutsceneDefinition {
  readonly assetId: string;
  readonly completedActOrdinal: number;
  readonly nextActOrdinal: number;
  readonly audioCue: CampaignAudioCue;
  readonly staticSrc: string;
  readonly animationSrc: string;
  readonly canvas: {
    readonly width: number;
    readonly height: number;
  };
  readonly animationRect: {
    readonly x: number;
    readonly y: number;
    readonly width: number;
    readonly height: number;
  };
}

const CUTSCENE_ROOT = '/assets/cutscenes';

export const ACT_TRANSITION_CUTSCENES: readonly ActTransitionCutsceneDefinition[] = [
  {
    assetId: 'transition.animation.act1-to-act2',
    completedActOrdinal: 1,
    nextActOrdinal: 2,
    audioCue: 'transitionAct1ToAct2',
    staticSrc: `${CUTSCENE_ROOT}/act-01-to-02/static.png`,
    animationSrc: `${CUTSCENE_ROOT}/act-01-to-02/animation.gif`,
    canvas: { width: 1920, height: 1080 },
    animationRect: { x: 1090, y: 237, width: 382, height: 164 },
  },
  {
    assetId: 'transition.animation.act2-to-act3',
    completedActOrdinal: 2,
    nextActOrdinal: 3,
    audioCue: 'transitionAct2ToAct3',
    staticSrc: `${CUTSCENE_ROOT}/act-02-to-03/static.png`,
    animationSrc: `${CUTSCENE_ROOT}/act-02-to-03/animation.gif`,
    canvas: { width: 1920, height: 1080 },
    animationRect: { x: 1090, y: 237, width: 382, height: 164 },
  },
  {
    assetId: 'transition.animation.act3-to-act4',
    completedActOrdinal: 3,
    nextActOrdinal: 4,
    audioCue: 'transitionAct3ToAct4',
    staticSrc: `${CUTSCENE_ROOT}/act-03-to-04/static.png`,
    animationSrc: `${CUTSCENE_ROOT}/act-03-to-04/animation.gif`,
    canvas: { width: 1920, height: 1080 },
    animationRect: { x: 1173, y: 229, width: 278, height: 209 },
  },
  {
    assetId: 'transition.animation.act4-to-act5',
    completedActOrdinal: 4,
    nextActOrdinal: 5,
    audioCue: 'transitionAct4ToAct5',
    staticSrc: `${CUTSCENE_ROOT}/act-04-to-05/static.png`,
    animationSrc: `${CUTSCENE_ROOT}/act-04-to-05/animation.gif`,
    canvas: { width: 1920, height: 1080 },
    animationRect: { x: 1147, y: 229, width: 278, height: 209 },
  },
  {
    assetId: 'transition.animation.act5-to-act6',
    completedActOrdinal: 5,
    nextActOrdinal: 6,
    audioCue: 'transitionAct5ToAct6',
    staticSrc: `${CUTSCENE_ROOT}/act-05-to-06/static.png`,
    animationSrc: `${CUTSCENE_ROOT}/act-05-to-06/animation.gif`,
    canvas: { width: 1920, height: 1080 },
    animationRect: { x: 1090, y: 237, width: 382, height: 164 },
  },
];

export function actTransitionCutsceneFor(
  completedActOrdinal: number,
): ActTransitionCutsceneDefinition | null {
  return (
    ACT_TRANSITION_CUTSCENES.find(
      (cutscene) => cutscene.completedActOrdinal === completedActOrdinal,
    ) ?? null
  );
}
