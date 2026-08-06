export type PlainObject = Record<string, unknown>;

export function readObject(value: unknown, context: string): PlainObject {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new TypeError(`${context} must be an object`);
  }

  return value as PlainObject;
}

export function assertExactKeys(
  object: PlainObject,
  allowedKeys: readonly string[],
  context: string,
): void {
  const allowed = new Set(allowedKeys);
  const unknownKeys = Object.keys(object).filter((key) => !allowed.has(key));

  if (unknownKeys.length > 0) {
    throw new TypeError(`${context} contains unknown fields: ${unknownKeys.join(', ')}`);
  }
}

export function readString(
  value: unknown,
  context: string,
  options: { minLength?: number; maxLength?: number } = {},
): string {
  if (typeof value !== 'string') {
    throw new TypeError(`${context} must be a string`);
  }

  const minLength = options.minLength ?? 1;
  const maxLength = options.maxLength ?? Number.MAX_SAFE_INTEGER;

  if (value.length < minLength || value.length > maxLength || value.includes('\u0000')) {
    throw new RangeError(`${context} must contain ${minLength}-${maxLength} safe characters`);
  }

  return value;
}

export function readBoolean(value: unknown, context: string): boolean {
  if (typeof value !== 'boolean') {
    throw new TypeError(`${context} must be a boolean`);
  }

  return value;
}

export function readInteger(
  value: unknown,
  context: string,
  options: { min?: number; max?: number } = {},
): number {
  if (!Number.isInteger(value)) {
    throw new TypeError(`${context} must be an integer`);
  }

  const numberValue = value as number;
  const min = options.min ?? Number.MIN_SAFE_INTEGER;
  const max = options.max ?? Number.MAX_SAFE_INTEGER;

  if (numberValue < min || numberValue > max) {
    throw new RangeError(`${context} must be between ${min} and ${max}`);
  }

  return numberValue;
}

export function readEnum<const T extends readonly string[]>(
  value: unknown,
  allowed: T,
  context: string,
): T[number] {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new TypeError(`${context} must be one of: ${allowed.join(', ')}`);
  }

  return value as T[number];
}

export function readArray(
  value: unknown,
  context: string,
  options: { minLength?: number; maxLength?: number } = {},
): readonly unknown[] {
  if (!Array.isArray(value)) {
    throw new TypeError(`${context} must be an array`);
  }

  const minLength = options.minLength ?? 0;
  const maxLength = options.maxLength ?? Number.MAX_SAFE_INTEGER;

  if (value.length < minLength || value.length > maxLength) {
    throw new RangeError(`${context} must contain ${minLength}-${maxLength} items`);
  }

  return value;
}
