export interface PlayerIdentity {
  readonly provider: 'steam' | 'web' | 'test';
  readonly subject: string;
  readonly displayName: string;
}

export interface PlatformPort {
  isAvailable(): boolean;
  getCurrentUser(): Promise<PlayerIdentity | null>;
  unlockAchievement(achievementId: string): Promise<void>;
  openOverlay(target: 'achievements' | 'friends' | 'store'): Promise<boolean>;
}

export interface CommunityChoiceSubmission {
  readonly idempotencyKey: string;
  readonly chapterId: string;
  readonly questionId: string;
  readonly optionId: string;
}

export interface CommunityChoiceSummary {
  readonly total: number;
  readonly selected: number;
}

export interface CommunityPort {
  submitChoice(submission: CommunityChoiceSubmission): Promise<CommunityChoiceSummary | null>;
}
