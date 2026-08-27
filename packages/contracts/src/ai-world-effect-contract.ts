import { AI_WORLD_BELIEF_EVIDENCE_KINDS } from './ai-world';
import {
  WORLD_INTENTION_URGENCIES,
  WORLD_KNOWLEDGE_SOURCE_KINDS,
  WORLD_RELATIONSHIP_ATTITUDES,
  WORLD_TRUST_EVIDENCE_KINDS,
} from './world';

export type AiWorldEffectFieldRule =
  | { readonly kind: 'stable_id' }
  | { readonly kind: 'stable_id_or_player' }
  | { readonly kind: 'status_id' }
  | { readonly kind: 'boolean' }
  | { readonly kind: 'literal'; readonly value: string }
  | { readonly kind: 'enum'; readonly values: readonly string[] }
  | {
      readonly kind: 'string';
      readonly minLength: number;
      readonly maxLength: number;
    }
  | { readonly kind: 'integer'; readonly min: number; readonly max: number };

export interface AiWorldEffectFieldContract {
  readonly name: string;
  readonly rule: AiWorldEffectFieldRule;
}

export interface AiWorldEffectItemVariantContract {
  readonly label: string;
  readonly fields: readonly AiWorldEffectFieldContract[];
}

export const AI_WORLD_EFFECT_COLLECTION_KEYS = [
  'evidence',
  'beliefUpdates',
  'knowledgeUpdates',
  'intentionUpdates',
  'commitmentUpdates',
  'matterUpdates',
] as const;

export type AiWorldEffectCollectionKey = (typeof AI_WORLD_EFFECT_COLLECTION_KEYS)[number];

const stableId = { kind: 'stable_id' } as const;
const shortText = { kind: 'string', minLength: 1, maxLength: 240 } as const;
const transition = {
  label: '转换既有状态',
  fields: [
    { name: 'targetId', rule: stableId },
    { name: 'status', rule: { kind: 'status_id' } },
  ],
} as const;

export const AI_WORLD_EFFECT_ITEM_CONTRACTS = {
  evidence: {
    variants: [
      {
        label: '记录',
        fields: [
          {
            name: 'kind',
            rule: { kind: 'enum', values: WORLD_TRUST_EVIDENCE_KINDS },
          },
          { name: 'summary', rule: shortText },
        ],
      },
    ],
  },
  beliefUpdates: {
    variants: [
      {
        label: '更新',
        fields: [
          { name: 'beliefId', rule: stableId },
          {
            name: 'proposition',
            rule: { kind: 'string', minLength: 1, maxLength: 400 },
          },
          { name: 'confidence', rule: { kind: 'integer', min: 0, max: 100 } },
          {
            name: 'evidenceKind',
            rule: { kind: 'enum', values: AI_WORLD_BELIEF_EVIDENCE_KINDS },
          },
        ],
      },
    ],
  },
  knowledgeUpdates: {
    variants: [
      {
        label: '新建',
        fields: [
          { name: 'knowledgeId', rule: stableId },
          { name: 'factId', rule: stableId },
          {
            name: 'sourceKind',
            rule: { kind: 'enum', values: WORLD_KNOWLEDGE_SOURCE_KINDS },
          },
        ],
      },
    ],
  },
  intentionUpdates: {
    variants: [
      {
        label: '新建',
        fields: [
          { name: 'intentionId', rule: stableId },
          { name: 'summary', rule: shortText },
          {
            name: 'urgency',
            rule: { kind: 'enum', values: WORLD_INTENTION_URGENCIES },
          },
          { name: 'status', rule: { kind: 'literal', value: 'active' } },
        ],
      },
      transition,
    ],
  },
  commitmentUpdates: {
    variants: [
      {
        label: '新建',
        fields: [
          { name: 'commitmentId', rule: stableId },
          { name: 'summary', rule: shortText },
          { name: 'madeToCharacterId', rule: { kind: 'stable_id_or_player' } },
          { name: 'status', rule: { kind: 'literal', value: 'active' } },
        ],
      },
      transition,
    ],
  },
  matterUpdates: {
    variants: [
      {
        label: '新建',
        fields: [
          { name: 'matterId', rule: stableId },
          { name: 'summary', rule: shortText },
          { name: 'playerVisible', rule: { kind: 'boolean' } },
          { name: 'status', rule: { kind: 'literal', value: 'open' } },
        ],
      },
      transition,
    ],
  },
} as const satisfies Record<
  AiWorldEffectCollectionKey,
  { readonly variants: readonly AiWorldEffectItemVariantContract[] }
>;

export const AI_WORLD_RELATIONSHIP_ATTITUDE_UPDATE_VALUES = WORLD_RELATIONSHIP_ATTITUDES;
