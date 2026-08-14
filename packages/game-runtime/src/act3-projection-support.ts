import { characterContinuityProfile } from '@longzhong/chapter-content';
import type { WorldState } from '@longzhong/contracts';

const ATTITUDES: Readonly<Record<string, string>> = {
  neutral: '按职分相待',
  receptive: '愿意听取',
  wary: '有所保留',
  irritated: '明显不悦',
  hostile: '公开敌意',
};

export function projectAct3Relationships(state: WorldState, actorName: (id: string) => string) {
  return state.characterStates.map((character) => {
    const profile = characterContinuityProfile(character.characterId);
    return {
      characterId: character.characterId,
      characterName: actorName(character.characterId),
      present: character.present && character.locationId === state.playerState.locationId,
      publicRole: profile?.publicRole ?? '现场人物',
      baseRelationToPlayer: profile?.baseRelationToPlayer ?? '关系尚未明确。',
      attitude: ATTITUDES[character.relationshipToPlayer.attitude] ?? '态度尚不明确',
      manifestedRecognition:
        character.trustEvidence.at(-1)?.summary ?? '目前只按公开身份和职分相待。',
      recentEvidence: character.trustEvidence.slice(-5).map((item) => ({ summary: item.summary })),
      visibleOpenMatters: character.unresolvedMatters
        .filter((item) => item.playerVisible && item.status === 'open')
        .map((item) => item.summary),
    };
  });
}

export function projectAct3Metrics(state: WorldState) {
  const labels = {
    intelligence: '情报',
    coordination: '协同',
    readiness: '战备',
    standing: '声望',
  } as const;
  return {
    metrics: Object.entries(state.campaign.metrics).map(([metricId, value]) => ({
      metricId: metricId as keyof typeof labels,
      label: labels[metricId as keyof typeof labels],
      value,
    })),
    recentMetricEvidence: state.campaign.metricEvidence.slice(-8).map((item) => ({
      evidenceId: item.evidenceId,
      actId: item.actId,
      metricId: item.metricId,
      metricLabel: labels[item.metricId],
      delta: item.delta,
      reason: item.reason,
      priorValue: item.resultingValue - item.delta,
      resultingValue: item.resultingValue,
    })),
  };
}
