import {
  AI_WORLD_EFFECT_COLLECTION_KEYS,
  AI_WORLD_EFFECT_ITEM_CONTRACTS,
  AI_WORLD_RELATIONSHIP_ATTITUDE_UPDATE_VALUES,
  type AiWorldEffectCollectionKey,
  type AiWorldEffectFieldRule,
  type AiWorldEffectItemVariantContract,
} from '@longzhong/contracts';

function formatRule(rule: AiWorldEffectFieldRule): string {
  switch (rule.kind) {
    case 'stable_id':
      return '<稳定ID>';
    case 'stable_id_or_player':
      return '<人物稳定ID|player>';
    case 'status_id':
      return '<请求允许的状态ID>';
    case 'boolean':
      return '<true|false>';
    case 'literal':
      return rule.value;
    case 'enum':
      return `<${rule.values.join('|')}>`;
    case 'string':
      return `<${rule.minLength}-${rule.maxLength}字字符串>`;
    case 'integer':
      return `<${rule.min}-${rule.max}整数>`;
  }
}

function formatVariant(variant: AiWorldEffectItemVariantContract): string {
  const fields = variant.fields.map((field) => `${field.name}:${formatRule(field.rule)}`).join(',');
  return `${variant.label}{${fields}}`;
}

function collectionInstruction(collection: AiWorldEffectCollectionKey): string {
  const variants = AI_WORLD_EFFECT_ITEM_CONTRACTS[collection].variants
    .map((variant) => formatVariant(variant))
    .join('或');
  return `${collection}每项只能是${variants}`;
}

function matchingCollections(feedback: string): readonly AiWorldEffectCollectionKey[] {
  const matches = AI_WORLD_EFFECT_COLLECTION_KEYS.filter((collection) =>
    feedback.includes(collection),
  );
  return matches.length > 0 ? matches : AI_WORLD_EFFECT_COLLECTION_KEYS;
}

function contractInstruction(collections: readonly AiWorldEffectCollectionKey[]): string {
  const collectionsText = collections.map(collectionInstruction).join('；');
  const attitudes = AI_WORLD_RELATIONSHIP_ATTITUDE_UPDATE_VALUES.join('|');
  return `人物状态数组必须严格使用公共契约：${collectionsText}；relationshipAttitudeUpdate只能是null或<${attitudes}>。没有合法变化时对应数组必须返回[]，不得添加近义字段、说明字段或自行改名。`;
}

export function worldEffectContractInstruction(): string {
  return contractInstruction(AI_WORLD_EFFECT_COLLECTION_KEYS);
}

export function worldEffectContractRepairInstruction(feedback: string): string {
  return `按失败路径修正人物状态结构：${contractInstruction(matchingCollections(feedback))}`;
}
