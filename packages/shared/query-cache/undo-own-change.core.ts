type Fields = Readonly<Record<string, unknown>>;
export type Undo = (before: unknown, written: unknown, now: unknown) => unknown;

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isList(value: unknown): value is readonly unknown[] {
  return Array.isArray(value);
}

export function isSame(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function selectOwnKey(item: Fields): string | undefined {
  return [item.id, item.slug, item.path].find((value) => typeof value === 'string');
}

function selectKey(item: unknown): string {
  if (!isFields(item)) return JSON.stringify(item);
  const own = selectOwnKey(item);
  if (own !== undefined) return own;
  const references = Object.entries(item).filter(([name]) => name.endsWith('Id'));
  return JSON.stringify(references.length === 0 ? item : references);
}

function indexByKey(items: readonly unknown[]): ReadonlyMap<string, unknown> {
  return new Map(items.map((item) => [selectKey(item), item]));
}

function hasRepeatedKey(items: readonly unknown[]): boolean {
  return indexByKey(items).size !== items.length;
}

export function undoWholeValue(before: unknown, written: unknown, now: unknown): unknown {
  return isSame(now, written) ? before : now;
}

function isReplacedByReference(written: unknown, now: unknown): boolean {
  return isFields(now) && selectOwnKey(now) === undefined && !isSame(written, now);
}

function undoInFields(before: Fields, written: Fields, now: Fields, undoField: Undo): Fields {
  const names = new Set([...Object.keys(before), ...Object.keys(now)]);
  return Object.fromEntries(
    [...names]
      .map((name) => [name, undoField(before[name], written[name], now[name])] as const)
      .filter(([, value]) => value !== undefined),
  );
}

function undoInList(
  before: readonly unknown[],
  written: readonly unknown[],
  now: readonly unknown[],
): unknown {
  if ([before, written, now].some(hasRepeatedKey)) return undoWholeValue(before, written, now);
  const beforeByKey = indexByKey(before);
  const writtenByKey = indexByKey(written);
  const nowByKey = indexByKey(now);
  const isShared = (key: string) => beforeByKey.has(key) && nowByKey.has(key);
  const selectOrder = (items: ReadonlyMap<string, unknown>) => [...items.keys()].filter(isShared);
  const orderNow = selectOrder(nowByKey);
  const isOrderWritten = isSame(orderNow, selectOrder(writtenByKey));
  const rows = (isOrderWritten ? selectOrder(beforeByKey) : orderNow)
    .map((key) => undoOwnChange(beforeByKey.get(key), writtenByKey.get(key), nowByKey.get(key)))
    .values();
  const isKept = (key: string) =>
    beforeByKey.has(key) ||
    !writtenByKey.has(key) ||
    isReplacedByReference(writtenByKey.get(key), nowByKey.get(key));
  const undone = [...nowByKey.keys()]
    .filter(isKept)
    .map((key) => (beforeByKey.has(key) ? rows.next().value : nowByKey.get(key)));
  return [...beforeByKey.entries()].reduce(
    (items, [key, item], position) =>
      writtenByKey.has(key) || nowByKey.has(key) ? items : items.toSpliced(position, 0, item),
    undone,
  );
}

// @FollowsBlueprint utils-pure-module
export function undoOwnChange(before: unknown, written: unknown, now: unknown): unknown {
  if (isList(before) && isList(written) && isList(now)) return undoInList(before, written, now);
  if (!isFields(before) || !isFields(written) || !isFields(now)) {
    return undoWholeValue(before, written, now);
  }
  const ownKey = selectOwnKey(before);
  const isOneRecord = ownKey === selectOwnKey(written) && ownKey === selectOwnKey(now);
  if (!isOneRecord) return undoWholeValue(before, written, now);
  return undoInFields(before, written, now, ownKey === undefined ? undoOwnChange : undoWholeValue);
}
