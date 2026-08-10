import { FIRST_VERTICAL_SLICE_CONTENT } from '@longzhong/chapter-content';
import type {
  AiFactDisclosure,
  AiSpeakerContext,
  AiVisibleFact,
  CharacterId,
  FactId,
  GameState,
} from '@longzhong/contracts';

function jsonEquals(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

export function visibleFactForAi(
  state: GameState,
  factId: FactId,
  disclosure: AiFactDisclosure,
): AiVisibleFact {
  const value = state.confirmedFacts[factId];
  if (value === undefined) throw new Error(`AI context requires ${factId}`);
  const display = FIRST_VERTICAL_SLICE_CONTENT.aiContext.factDisplays.find(
    (candidate) => candidate.factId === factId,
  );
  if (display?.kind === 'player_text') {
    if (typeof value !== 'string') throw new Error(`AI player text ${factId} must be a string`);
    return {
      key: factId,
      value,
      disclosure,
      statement: `${display.prefix}“${value}”`,
    };
  }
  const selection = display?.selections.find((candidate) => jsonEquals(candidate.value, value));
  if (selection === undefined) throw new Error(`AI context has no safe statement for ${factId}`);
  return { key: factId, value, disclosure, statement: selection.statement };
}

function dispositionFor(state: GameState, speakerId: CharacterId): string | null {
  const character = state.characterStates.find((candidate) => candidate.characterId === speakerId);
  const latest = character?.evaluations.reduce(
    (selected, evaluation) =>
      selected === null || evaluation.updatedSequence > selected.updatedSequence
        ? evaluation
        : selected,
    null as NonNullable<typeof character>['evaluations'][number] | null,
  );
  if (latest === null || latest === undefined) return null;
  const display = FIRST_VERTICAL_SLICE_CONTENT.aiContext.evaluationDisplays.find(
    (candidate) => candidate.levelId === latest.levelId,
  );
  if (display === undefined) throw new Error(`AI context has no display for ${latest.levelId}`);
  return display.summary;
}

export function speakerContextForAi(state: GameState, speakerId: CharacterId): AiSpeakerContext {
  const speaker = FIRST_VERTICAL_SLICE_CONTENT.speakers.find(
    (candidate) => candidate.speakerId.toString() === speakerId.toString(),
  );
  if (speaker === undefined) throw new Error(`AI context has no speaker profile for ${speakerId}`);
  const memories = state.memories
    .filter((memory) => memory.characterId === speakerId)
    .slice(-12)
    .map((memory) => {
      const display = FIRST_VERTICAL_SLICE_CONTENT.aiContext.memoryDisplays.find(
        (candidate) => candidate.semanticId === memory.semanticId,
      );
      if (display === undefined)
        throw new Error(`AI context has no display for ${memory.semanticId}`);
      return {
        semanticId: memory.semanticId,
        summary: display.summary,
        salience: memory.salience,
        sequence: memory.sequence,
      };
    });
  const knownFacts = state.knowledge
    .filter(
      (record) => record.knower.kind === 'character' && record.knower.characterId === speakerId,
    )
    .map((record) => visibleFactForAi(state, record.factId, 'confirmed_result'));
  const openMatters = state.openMatters
    .filter((matter) => matter.characterId === speakerId)
    .map((matter) => {
      const display = FIRST_VERTICAL_SLICE_CONTENT.playerContext.matterDisplays.find(
        (candidate) => candidate.matterId === matter.matterId,
      );
      if (display === undefined)
        throw new Error(`AI context has no display for ${matter.matterId}`);
      return { matterId: matter.matterId, summary: display.summary };
    });
  return {
    persona: speaker.aiPersona,
    speechStyle: speaker.speechStyle,
    currentDisposition: dispositionFor(state, speakerId),
    memories,
    knownFacts,
    openMatters,
  };
}
