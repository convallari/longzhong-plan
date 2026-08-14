import { useEffect, useRef, useSyncExternalStore } from 'react';

import { Act3WorldSessionModel } from './use-act3-world-session';

export function useAct3WorldSession(target: Window) {
  const modelRef = useRef<Act3WorldSessionModel | null>(null);
  modelRef.current ??= new Act3WorldSessionModel(target);
  const model = modelRef.current;
  const snapshot = useSyncExternalStore(model.subscribe, model.getSnapshot);
  useEffect(() => {
    void model.boot();
    return () => void model.close();
  }, [model]);
  return {
    ...snapshot,
    boot: model.boot,
    startNew: model.startNew,
    load: model.load,
    submit: model.submit,
    tick: model.tick,
    continueScene: model.continueScene,
    settleAct: model.settleAct,
    retryRecap: model.retryRecap,
    enterNextAct: model.enterNextAct,
    generateBiography: model.generateBiography,
    pause: model.pause,
    resume: model.resume,
    retryEvolution: model.retryEvolution,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
    setAudioMuted: model.setAudioMuted,
    setEffectsVolume: model.setEffectsVolume,
    playAudioCue: model.playAudioCue,
  };
}
