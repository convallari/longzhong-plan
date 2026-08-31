import { useEffect, useRef, useState } from 'react';

import {
  ACT_TRANSITION_DURATION_MS,
  type ActTransitionCutsceneDefinition,
} from '../act-transition-cutscene-data';
import { BookFrame } from './book-frame';

function usePrefersReducedMotion(): boolean {
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return reducedMotion;
}

function useSinglePageCutscene(): boolean {
  const [singlePage, setSinglePage] = useState(
    () => window.matchMedia('(max-width: 900px), (orientation: portrait)').matches,
  );
  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px), (orientation: portrait)');
    const update = () => setSinglePage(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return singlePage;
}

interface ActTransitionCutsceneProps {
  readonly cutscene: ActTransitionCutsceneDefinition;
  readonly completedActLabel: string;
  readonly onComplete: () => void | Promise<void>;
}

type CutsceneCrop = 'full' | 'portrait' | 'detail';

function CutsceneCanvas({
  cutscene,
  crop,
  showAnimation,
  onStaticLoad,
  onStaticError,
}: {
  readonly cutscene: ActTransitionCutsceneDefinition;
  readonly crop: CutsceneCrop;
  readonly showAnimation: boolean;
  readonly onStaticLoad: () => void;
  readonly onStaticError: () => void;
}) {
  const viewBox =
    crop === 'portrait'
      ? '80 40 720 1000'
      : crop === 'detail'
        ? '760 20 1100 1040'
        : `0 0 ${cutscene.canvas.width} ${cutscene.canvas.height}`;
  return (
    <svg
      className={`act-transition-cutscene__canvas act-transition-cutscene__canvas--${crop}`}
      viewBox={viewBox}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="幕间过场画页"
    >
      <image
        href={cutscene.staticSrc}
        width={cutscene.canvas.width}
        height={cutscene.canvas.height}
        onLoad={onStaticLoad}
        onError={onStaticError}
      />
      {showAnimation && (
        <image
          href={cutscene.animationSrc}
          x={cutscene.animationRect.x}
          y={cutscene.animationRect.y}
          width={cutscene.animationRect.width}
          height={cutscene.animationRect.height}
        />
      )}
    </svg>
  );
}

export function ActTransitionCutscene({
  cutscene,
  completedActLabel,
  onComplete,
}: ActTransitionCutsceneProps) {
  const heading = useRef<HTMLHeadingElement>(null);
  const onCompleteRef = useRef(onComplete);
  const reducedMotion = usePrefersReducedMotion();
  const singlePage = useSinglePageCutscene();
  const [staticState, setStaticState] = useState<'loading' | 'ready' | 'failed'>('loading');

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);
  useEffect(() => heading.current?.focus(), [cutscene.assetId]);
  useEffect(() => {
    const timeoutId = window.setTimeout(
      () => void onCompleteRef.current(),
      ACT_TRANSITION_DURATION_MS,
    );
    return () => window.clearTimeout(timeoutId);
  }, [cutscene.assetId]);

  const showAnimation = !reducedMotion;
  const onStaticLoad = () => setStaticState('ready');
  const onStaticError = () => setStaticState('failed');
  return (
    <BookFrame
      label={`${completedActLabel}与第${cutscene.nextActOrdinal}幕之间的过场`}
      className="act-transition-cutscene-spread"
    >
      <h1 className="sr-only" ref={heading} tabIndex={-1}>
        {completedActLabel}已经收录，正在翻向第{cutscene.nextActOrdinal}幕
      </h1>
      <div className="act-transition-cutscene__stage">
        <p
          className="act-transition-cutscene__fallback"
          hidden={staticState === 'ready'}
          role={staticState === 'failed' ? 'alert' : 'status'}
        >
          {staticState === 'failed' ? '过场画页未能载入，即将继续翻页。' : '正在展开过场画页…'}
        </p>
        {singlePage ? (
          <div className="act-transition-cutscene__single-page">
            <CutsceneCanvas
              cutscene={cutscene}
              crop="portrait"
              showAnimation={false}
              onStaticLoad={onStaticLoad}
              onStaticError={onStaticError}
            />
            <CutsceneCanvas
              cutscene={cutscene}
              crop="detail"
              showAnimation={showAnimation}
              onStaticLoad={onStaticLoad}
              onStaticError={onStaticError}
            />
          </div>
        ) : (
          <CutsceneCanvas
            cutscene={cutscene}
            crop="full"
            showAnimation={showAnimation}
            onStaticLoad={onStaticLoad}
            onStaticError={onStaticError}
          />
        )}
      </div>
    </BookFrame>
  );
}
