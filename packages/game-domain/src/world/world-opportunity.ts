import type { CharacterId } from '@longzhong/contracts';

export interface WorldOpportunity {
  readonly actorId: CharacterId;
  readonly reason: 'character_decision' | 'history_pressure' | 'player_input';
  readonly attractorId: string | null;
}
