type RawLine = {
  readonly lineId: string;
  readonly kind: 'dialogue' | 'narration' | 'system' | 'thought';
  readonly speakerId: string | null;
  readonly text: string;
};

export function dialogue(lineId: string, speakerId: string, text: string): RawLine {
  return { lineId, kind: 'dialogue', speakerId, text };
}

export function narration(lineId: string, text: string): RawLine {
  return { lineId, kind: 'narration', speakerId: null, text };
}

export function system(lineId: string, text: string): RawLine {
  return { lineId, kind: 'system', speakerId: null, text };
}

export function thought(lineId: string, speakerId: string, text: string): RawLine {
  return { lineId, kind: 'thought', speakerId, text };
}
