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
    miniGameEnabled: model.isMiniGameEnabled,
    playMiniGame: model.playMiniGame,
    boot: model.boot,
    startNew: model.startNew,
    load: model.load,
    submit: model.submit,
    settleAct: model.settleAct,
    retryRecap: model.retryRecap,
    enterNextAct: model.enterNextAct,
    generateBiography: model.generateBiography,
    pause: model.pause,
    resume: model.resume,
    retryEvolution: model.retryEvolution,
    returnToDirectory: model.returnToDirectory,
    deleteSlot: model.deleteSlot,
    refreshSlots: model.refreshSlots,
    getSystemLifecycleSnapshot: () => ({
      phase: snapshot.phase,
      hasWorld: snapshot.phase === 'playing' && snapshot.view !== null,
      paused: snapshot.view?.paused ?? false,
    }),
    setAudioMuted: model.setAudioMuted,
    setEffectsVolume: model.setEffectsVolume,
    playAudioCue: model.playAudioCue,
    unlockAudio: model.unlockAudio,
  };
}
