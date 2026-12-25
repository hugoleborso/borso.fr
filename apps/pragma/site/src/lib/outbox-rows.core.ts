import {
  compareChanges,
  isExpired,
  type KeptChange,
  readBody,
  readCreatedId,
  readFieldNames,
  readPathname,
  selectWaitingChanges,
} from './outbox.core';
import { selectNamingFields } from './typed-texts.core';

const IDENTIFIER = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}';
const ANY_IDENTIFIER = new RegExp(IDENTIFIER, 'giu');
const IDENTIFIERS_IN_A_ROW = new RegExp(`(?:/${IDENTIFIER})+`, 'giu');
const IDENTIFIERS_AT_THE_END = new RegExp(`(?:/${IDENTIFIER})+$`, 'iu');
const ROWS_BEFORE_IT = /"precedingIds":\[[^\]]*\]/u;
const ROW_OF_A_ROOT = new RegExp(`^/api/[^/]+/(${IDENTIFIER})$`, 'iu');

export function readIdentifiers(text: string): readonly string[] {
  return text.match(ANY_IDENTIFIER) ?? [];
}

export function readEndingIdentifiers(pathname: string): readonly string[] {
  return readIdentifiers(String(IDENTIFIERS_AT_THE_END.exec(pathname)?.[0]));
}

function readWrittenRows(change: KeptChange): string {
  return String(change.body).split(ROWS_BEFORE_IT).join();
}

function readRow(change: KeptChange): readonly string[] {
  const path = [readPathname(change.path), readCreatedId(change)].join('/');
  return readIdentifiers(String(path.match(IDENTIFIERS_IN_A_ROW)?.at(-1)));
}

function readRowFields(change: KeptChange): Readonly<Record<string, unknown>> {
  return readRow(change).length === 0 ? selectNamingFields(readBody(change)) : {};
}

function isWithin(identifiers: readonly string[], others: readonly string[]): boolean {
  return identifiers.every((identifier) => others.includes(identifier));
}

function isWritingSameRow(earlier: KeptChange, later: KeptChange): boolean {
  const [earlierRow, laterRow] = [readRow(earlier), readRow(later)];
  const [earlierBody, laterBody] = [
    readIdentifiers(readWrittenRows(earlier)),
    readIdentifiers(readWrittenRows(later)),
  ];
  const isNamedByPath = earlierRow.length > 0 || laterRow.length > 0;
  if (!isNamedByPath) {
    const isSameList = isWithin(earlierBody, laterBody) || isWithin(laterBody, earlierBody);
    const isSameName =
      JSON.stringify(readRowFields(earlier)) === JSON.stringify(readRowFields(later));
    return earlier.path === later.path && isSameName && isSameList;
  }
  return (
    earlierRow.join() === laterRow.join() ||
    (earlierRow.length > 0 && isWithin(earlierRow, laterBody)) ||
    (laterRow.length > 0 && isWithin(laterRow, earlierBody))
  );
}

function isNamingCreatedRow(change: KeptChange, creation: KeptChange): boolean {
  const createdId = readCreatedId(creation);
  return (
    createdId !== null &&
    [change.path, readWrittenRows(change)].some((text) => text.includes(createdId))
  );
}

function isHeldBehind(change: KeptChange, earlier: KeptChange): boolean {
  const isSameRow = earlier.root === change.root && isWritingSameRow(earlier, change);
  return isSameRow || isNamingCreatedRow(change, earlier);
}

function selectHeldKeys(
  changes: readonly KeptChange[],
  memberId: string | null,
): ReadonlySet<string> {
  const heldKeys = new Set<string>();
  const own = changes.filter((change) => change.memberId === memberId);
  for (const change of own) {
    const isWaiting = change.state === 'waiting';
    const isHeld = own
      .slice(0, own.indexOf(change))
      .filter((earlier) => earlier.canSendAgain || heldKeys.has(earlier.key))
      .some((earlier) => isHeldBehind(change, earlier));
    if (isWaiting && isHeld) heldKeys.add(change.key);
  }
  return heldKeys;
}

// @FollowsBlueprint core-projection
export function toDeparture(change: KeptChange): KeptChange {
  const named = readIdentifiers(readWrittenRows(change)).toSorted();
  return {
    ...change,
    headers: {},
    body: JSON.stringify({ id: readCreatedId(change), named, ...readRowFields(change) }),
    refusedWith: undefined,
  };
}

export function isOvertakenBy(change: KeptChange, departure: KeptChange): boolean {
  return (
    departure.memberId === change.memberId &&
    compareChanges(change, departure) < 0 &&
    isWritingSameRow(change, departure)
  );
}

function isNoteOfSameRow(left: KeptChange, right: KeptChange): boolean {
  return left.memberId === right.memberId && left.path === right.path && left.body === right.body;
}

// @FollowsBlueprint core-projection
export function withDeparture(
  departures: readonly KeptChange[],
  change: KeptChange,
): readonly KeptChange[] {
  const note = toDeparture(change);
  const sameRow = departures.filter((departure) => isNoteOfSameRow(departure, note));
  const others = departures.filter((departure) => !sameRow.includes(departure));
  return [...others, ...[...sameRow, note].toSorted(compareChanges).slice(-1)];
}

function identifySending(change: KeptChange): string {
  const isCreation = change.method === 'POST';
  return JSON.stringify([
    change.method,
    readPathname(change.path),
    isCreation
      ? (readCreatedId(change) ?? change.body)
      : [readRowFields(change), readFieldNames(change)],
  ]);
}

function identifyThing(change: KeptChange, isOrderKept: boolean): string {
  const pathname = readPathname(change.path);
  const createdId = readCreatedId(change);
  const inPath = readEndingIdentifiers(pathname);
  const inBody = createdId === null ? readIdentifiers(String(change.body)) : [createdId];
  const named = inPath.length > 0 ? inPath : inBody;
  const inOrder = isOrderKept ? named : named.toSorted();
  const names = named.length > 0 ? inOrder : Object.values(readRowFields(change));
  return JSON.stringify([pathname.replace(IDENTIFIERS_AT_THE_END, ''), names]);
}

function isNamedAtTheEnd(change: KeptChange): boolean {
  return readEndingIdentifiers(readPathname(change.path)).length > 0;
}

function isHolderDeleted(refused: KeptChange, deletion: KeptChange): boolean {
  const holder = String(ROW_OF_A_ROOT.exec(readPathname(deletion.path))?.[1]);
  const path = readPathname(refused.path);
  const isNamedByFields = refused.method === 'PUT' && readIdentifiers(path).length === 0;
  const names = isNamedByFields ? Object.values(readBody(refused)) : path.split('/');
  return names.includes(holder);
}

function isChangingSameThing(refused: KeptChange, accepted: KeptChange): boolean {
  const isOrderKept = isNamedAtTheEnd(refused) && isNamedAtTheEnd(accepted);
  const isSameThing = identifyThing(refused, isOrderKept) === identifyThing(accepted, isOrderKept);
  if (accepted.method === 'DELETE') return isSameThing || isHolderDeleted(refused, accepted);
  const isCreating = [refused, accepted].some(({ method }) => method === 'POST');
  if (!isSameThing || isCreating) return false;
  if (refused.method === 'DELETE') return !isNamedAtTheEnd(accepted);
  return isWithin(readFieldNames(refused), readFieldNames(accepted));
}

// @FollowsBlueprint core-decision
export function selectReplacedRefusals(
  changes: readonly KeptChange[],
  accepted: KeptChange,
): KeptChange[] {
  return changes.filter(
    (change) =>
      change.state === 'refused' &&
      change.memberId === accepted.memberId &&
      compareChanges(change, accepted) < 0 &&
      (identifySending(change) === identifySending(accepted) ||
        isChangingSameThing(change, accepted)),
  );
}

// @FollowsBlueprint core-decision
export function selectSentAgain(changes: readonly KeptChange[], sent: KeptChange): KeptChange[] {
  return changes.filter(
    (change) =>
      change.state === 'refused' &&
      !change.canSendAgain &&
      change.memberId === sent.memberId &&
      change.method === sent.method &&
      change.path === sent.path &&
      change.body === sent.body,
  );
}

export interface Withdrawal {
  readonly change: KeptChange;
  readonly canSendAgain: boolean;
}

// @FollowsBlueprint core-decision
export function selectWithdrawals(
  waiting: readonly KeptChange[],
  departures: readonly KeptChange[],
  now: number,
): Withdrawal[] {
  return waiting.flatMap((change): Withdrawal[] => {
    if (isExpired(change, now)) return [{ change, canSendAgain: false }];
    const isOvertaken = departures.some((departure) => isOvertakenBy(change, departure));
    return isOvertaken ? [{ change, canSendAgain: true }] : [];
  });
}

export function hasLaterChange(changes: readonly KeptChange[], change: KeptChange): boolean {
  return changes.some((other) => other.root === change.root && compareChanges(change, other) < 0);
}

export type NextChange =
  | { readonly kind: 'none' }
  | { readonly kind: 'blocked' }
  | { readonly kind: 'next'; readonly change: KeptChange };

// @FollowsBlueprint core-decision
export function selectNextChange(
  changes: readonly KeptChange[],
  memberId: string | null,
  root: string,
): NextChange {
  const heldKeys = selectHeldKeys(changes, memberId);
  const waiting = selectWaitingChanges(changes, memberId);
  const free = waiting.filter(({ key }) => !heldKeys.has(key));
  const change = free.find((candidate) => candidate.root === root);
  if (change === undefined) {
    return { kind: waiting.some((held) => held.root === root) ? 'blocked' : 'none' };
  }
  const isWaitingForAnotherRow = free
    .slice(0, free.indexOf(change))
    .some((earlier) => isNamingCreatedRow(change, earlier));
  return isWaitingForAnotherRow ? { kind: 'blocked' } : { kind: 'next', change };
}
