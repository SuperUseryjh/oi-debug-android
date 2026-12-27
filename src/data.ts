import type { JsonValue } from './api';

export type JsonObject = { [key: string]: JsonValue };

export function object(value: JsonValue): JsonObject | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value : null;
}
