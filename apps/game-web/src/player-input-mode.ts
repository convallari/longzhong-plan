import type { WorldPlayerInputKind } from '@longzhong/contracts';

export type PlayerInputMode = 'action' | 'speech';

export function worldInputKindFor(mode: PlayerInputMode): WorldPlayerInputKind {
  return mode === 'action' ? 'player_action' : 'player_utterance';
}
