import { isDeepStrictEqual } from 'node:util';
import { CHANGE_CONFLICT } from '@domain/change-conflict.core';
import { z } from 'zod';

export const seenValuesSchema = z.record(z.string(), z.unknown());

export type SeenValues = Readonly<z.infer<typeof seenValuesSchema>>;

function readAsAnswered(value: unknown): unknown {
  const answered: unknown = JSON.parse(JSON.stringify(value ?? null));
  return answered;
}

function readMoment(value: unknown): number {
  if (value instanceof Date) return value.getTime();
  return typeof value === 'string' ? Date.parse(value) : Number.NaN;
}

function isSameValue(left: unknown, right: unknown): boolean {
  if (left instanceof Date || right instanceof Date) return readMoment(left) === readMoment(right);
  return isDeepStrictEqual(readAsAnswered(left), readAsAnswered(right));
}

// @FollowsBlueprint core-decision
export function listConflictingFields(
  seen: SeenValues | undefined,
  written: object,
  stored: object,
): string[] {
  return Object.entries(seen ?? {}).flatMap(([field, seenValue]) => {
    const writtenValue: unknown = Reflect.get(written, field);
    if (writtenValue === undefined || !Object.hasOwn(stored, field)) return [];
    const storedValue: unknown = Reflect.get(stored, field);
    const isUnseenByItsAuthor = !isSameValue(storedValue, seenValue);
    return isUnseenByItsAuthor && !isSameValue(storedValue, writtenValue) ? [field] : [];
  });
}

export class ChangeConflictError extends Error {
  override readonly name = 'ChangeConflictError';

  constructor(readonly fields: readonly string[]) {
    super(CHANGE_CONFLICT);
  }
}

export function refuseUnseenChange(
  seen: SeenValues | undefined,
  written: object,
  stored: object,
): void {
  const fields = listConflictingFields(seen, written, stored);
  if (fields.length > 0) throw new ChangeConflictError(fields);
}

export function readChangeConflict(
  error: unknown,
): { readonly error: typeof CHANGE_CONFLICT; readonly fields: readonly string[] } | null {
  return error instanceof ChangeConflictError
    ? { error: CHANGE_CONFLICT, fields: error.fields }
    : null;
}
