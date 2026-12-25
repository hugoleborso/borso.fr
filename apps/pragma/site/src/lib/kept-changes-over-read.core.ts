import { type KeptChange, readBody, readCreatedId, readPathname } from './outbox.core';
import { readEndingIdentifiers, readIdentifiers } from './outbox-rows.core';
import { selectNamingFields } from './typed-texts.core';

function isNamedInOrder(row: object, identifiers: readonly string[]): boolean {
  const fields: readonly [string, unknown][] = Object.entries(row);
  const others = fields.filter(([field]) => field !== 'id').map(([, value]) => value);
  const named = [...others, Reflect.get(row, 'id')].filter((value) =>
    identifiers.some((identifier) => identifier === value),
  );
  return JSON.stringify(named) === JSON.stringify(identifiers);
}

function isNamedByPath(row: object, change: KeptChange): boolean {
  const pathname = readPathname(change.path);
  const identifiers = readEndingIdentifiers(pathname);
  return identifiers.length > 1
    ? isNamedInOrder(row, identifiers)
    : Reflect.get(row, 'id') === pathname.split('/').at(-1);
}

function isNamedByBody(row: object, change: KeptChange): boolean {
  if (change.method === 'POST' || readIdentifiers(change.path).length > 0) return false;
  const named = Object.entries(selectNamingFields(readBody(change))).filter(
    ([, value]) => readIdentifiers(String(value)).length > 0,
  );
  return named.length > 0 && named.every(([field, value]) => Reflect.get(row, field) === value);
}

function isRowOf(row: object, change: KeptChange): boolean {
  return isNamedByPath(row, change) || isNamedByBody(row, change);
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

function isObject(value: unknown): value is object {
  return typeof value === 'object' && value !== null;
}

function isDeleted(row: unknown, changes: readonly KeptChange[]): boolean {
  return (
    isObject(row) && changes.some((change) => change.method === 'DELETE' && isRowOf(row, change))
  );
}

// @FollowsBlueprint core-projection
export function applyKeptChanges<Answer>(answer: Answer, changes: readonly KeptChange[]): Answer;
export function applyKeptChanges(answer: unknown, changes: readonly KeptChange[]): unknown {
  if (Array.isArray(answer)) {
    const rows: readonly unknown[] = answer;
    return rows
      .filter((row) => !isDeleted(row, changes))
      .map((row) => applyKeptChanges(row, changes));
  }
  if (!isObject(answer)) return answer;
  const typed: readonly object[] = changes
    .filter((change) => isRowOf(answer, change))
    .map((change) => selectTypedFields(answer, change));
  const fields = typed.reduce<object>((row, change) => ({ ...row, ...change }), answer);
  return Object.fromEntries(
    Object.entries(fields).map(([name, value]) => [name, applyKeptChanges(value, changes)]),
  );
}

// @FollowsBlueprint core-decision
export function isReadingUnsentRow(
  queryKey: readonly unknown[],
  waiting: readonly KeptChange[],
): boolean {
  return waiting
    .map(readCreatedId)
    .some((createdId) => createdId !== null && queryKey.includes(createdId));
}
