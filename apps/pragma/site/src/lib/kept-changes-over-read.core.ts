import { type KeptChange, readBody, readPathname } from './outbox.core';

const SEGMENTS_IN_A_NAMED_ROW = 2;

function readChangedRowId(change: KeptChange): string | null {
  const segments = readPathname(change.path).split('/');
  const isEndingOnRow = segments.length % SEGMENTS_IN_A_NAMED_ROW === 0;
  return isEndingOnRow ? String(segments.at(-1)) : null;
}

function isTextOrNumber(value: unknown): boolean {
  return value === null || ['string', 'number'].includes(typeof value);
}

function selectTypedFields(row: object, change: KeptChange): object {
  const typed = Object.entries(readBody(change)).filter(
    ([field, value]) =>
      Object.hasOwn(row, field) && isTextOrNumber(value) && isTextOrNumber(Reflect.get(row, field)),
  );
  return Object.fromEntries(typed);
}

function applyToRow(row: unknown, change: KeptChange): readonly unknown[] {
  const isObject = typeof row === 'object' && row !== null;
  if (!isObject || Reflect.get(row, 'id') !== readChangedRowId(change)) return [row];
  return change.method === 'DELETE' ? [] : [{ ...row, ...selectTypedFields(row, change) }];
}

function applyToRows(rows: readonly unknown[], changes: readonly KeptChange[]): unknown[] {
  return changes.reduce<unknown[]>(
    (current, change) => current.flatMap((row) => applyToRow(row, change)),
    [...rows],
  );
}

// @FollowsBlueprint core-projection
export function applyKeptChanges<Answer>(answer: Answer, changes: readonly KeptChange[]): Answer {
  if (typeof answer !== 'object' || answer === null || Array.isArray(answer)) return answer;
  const lists = Object.entries(answer).flatMap(([name, value]) =>
    Array.isArray(value) ? [[name, applyToRows(value, changes)] as const] : [],
  );
  return { ...answer, ...Object.fromEntries(lists) };
}
