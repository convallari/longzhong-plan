export const TEST_AI_SPEAKER_CONTEXT = {
  persona: '第三顾时的张飞，直烈、护兄，也重军令。',
  speechStyle: '说话直接有力，不泄露未知事实。',
  currentDisposition: '对这名亲卫保持观察。',
  memories: [
    {
      semanticId: 'memory-semantic.zhangfei-restrained-at-cottage',
      summary: '记得自己被关羽劝住并回到外侧。',
      salience: 'high',
      sequence: 2,
    },
  ],
  knownFacts: [
    {
      key: 'fact.act4.no-fire',
      value: true,
      disclosure: 'confirmed_result',
      statement: '草庐没有起火。',
    },
  ],
  openMatters: [],
} as const;

export function testAiFact(
  key: string,
  value: unknown,
  disclosure: 'public' | 'player_supplied' | 'confirmed_result',
  statement: string,
) {
  return { key, value, disclosure, statement };
}
