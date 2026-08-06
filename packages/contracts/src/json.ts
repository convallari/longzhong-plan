import { readObject } from './validation';

export type JsonPrimitive = boolean | number | string | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export function parseJsonValue(value: unknown, context = 'value', depth = 0): JsonValue {
  if (depth > 16) {
    throw new RangeError(`${context} exceeds the maximum nesting depth`);
  }

  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    if (!Number.isFinite(value)) {
      throw new TypeError(`${context} must contain finite numbers`);
    }
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item, index) => parseJsonValue(item, `${context}[${index}]`, depth + 1));
  }

  const object = readObject(value, context);
  return Object.fromEntries(
    Object.entries(object).map(([key, item]) => [
      key,
      parseJsonValue(item, `${context}.${key}`, depth + 1),
    ]),
  );
}
