export type UniqueKeys = ReadonlyMap<string, readonly (readonly string[])[]>;

export interface SchemaKeys {
  readonly uniqueKeys: UniqueKeys;
  readonly requestKeyTables: ReadonlySet<string>;
}

type InsertedRow = ReadonlyMap<string, readonly string[]>;

interface ReadStatement {
  readonly kind: 'read';
  readonly tables: readonly string[];
  readonly values: readonly string[];
  readonly asksForList: boolean;
}

interface InsertStatement {
  readonly kind: 'insert';
  readonly table: string;
  readonly rows: readonly InsertedRow[];
  readonly canLoseItsKey: boolean;
}

interface ChangeStatement {
  readonly kind: 'change';
  readonly table: string;
  readonly values: readonly string[];
  readonly keepsEveryValue: boolean;
}

export type Statement = ReadStatement | InsertStatement | ChangeStatement;

export interface Answer {
  readonly count: number;
  readonly rows: readonly object[];
}

interface MissedRead {
  readonly tables: readonly string[];
  readonly values: ReadonlySet<string>;
  readonly workedOn: string | null;
}

export interface KeyOrder {
  readonly missedReads: readonly MissedRead[];
  readonly holdsKey: boolean;
}

export const NOTHING_SENT: KeyOrder = { missedReads: [], holdsKey: false };

const NAME = String.raw`(?:"?\w+"?\.)?"?(\w+)"?`;
const WRITE = new RegExp(
  String.raw`(?<!\b(?:for|do)\s+)\b(insert\s+into|update|delete\s+from)\s+${NAME}`,
  'iu',
);
const READ_TABLES = new RegExp(String.raw`\b(?:from|join)\s+${NAME}`, 'giu');
const INSERTED_COLUMNS = /^\s*\(([^)]*)\)\s*/u;
const INSERTED_VALUES = /^values\s*/iu;
const VALUES_TOKEN = /[(),]|[^(),]+/gu;
const PARAMETER = /\$(\d+)/gu;
const ASKS_FOR_LIST = /\b(?:in|any)\s*\(/iu;
const LEAVES_TAKEN_KEY_AND_TELLS = /\bon\s+conflict\b.*\bdo\s+nothing\s+returning\b/isu;
const KEEPS_EVERY_VALUE = /\bset\s+"(\w+)"\s*=\s*(?:"\w+"\.)?"\1"\s+where\b/iu;
const SAYS_NOTHING_WAS_FOUND: ReadonlySet<string> = new Set(['0', 'false', '[]']);

function listTexts(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(listTexts);
  const text = String(value);
  return value === null || value === undefined ? [] : [text];
}

export function readAnswer(answer: unknown): Answer {
  if (!Array.isArray(answer)) return { rows: [], count: 0 };
  return { rows: answer, count: Number(Reflect.get(answer, 'count')) };
}

function listParameters(text: string, parameters: readonly unknown[]): string[] {
  return [...text.matchAll(PARAMETER)].flatMap(([, position]) =>
    listTexts(parameters[Number(position) - 1]),
  );
}

function* splitRows(values: string): Generator<string, void> {
  let [depth, start] = [0, 0];
  for (const { 0: token, index } of values.matchAll(VALUES_TOKEN)) {
    if (token === ')') {
      depth -= 1;
      if (depth === 0) yield values.slice(start, index);
    } else if (token === '(') {
      if (depth === 0) start = index;
      depth += 1;
    } else if (depth === 0 && /[^\s,]/u.test(token)) return;
  }
}

function* splitCells(row: string): Generator<string, void> {
  let [depth, start] = [0, 0];
  for (const { 0: token, index } of row.matchAll(VALUES_TOKEN)) {
    if (token === '(') depth += 1;
    else if (token === ')') depth -= 1;
    else if (token === ',' && depth === 1) {
      yield row.slice(start, index);
      start = index;
    }
  }
  yield row.slice(start);
}

function readInsertedRows(afterTable: string, parameters: readonly unknown[]): InsertedRow[] {
  const [head, names = ''] = INSERTED_COLUMNS.exec(afterTable) ?? [''];
  const columns = names.split(',').map((name) => name.trim().replaceAll('"', ''));
  const source = afterTable.slice(head.length);
  if (!INSERTED_VALUES.test(source)) {
    return [new Map(columns.map((column) => [column, listParameters(source, parameters)]))];
  }
  return [...splitRows(source.replace(INSERTED_VALUES, ''))].map((row) => {
    const cells = [...splitCells(row)];
    return new Map(
      columns.map((column, position) => [
        column,
        listParameters(String(cells[position]), parameters),
      ]),
    );
  });
}

export function readStatement(text: string, sentParameters: unknown): Statement {
  const parameters: readonly unknown[] = Array.isArray(sentParameters) ? sentParameters : [];
  const write = WRITE.exec(text);
  const values = listParameters(text, parameters);
  if (write === null) {
    const tables = [...text.matchAll(READ_TABLES)].map(([, table]) => String(table));
    return { kind: 'read', tables, values, asksForList: ASKS_FOR_LIST.test(text) };
  }
  const table = String(write[2]);
  if (!String(write[1]).toLowerCase().startsWith('insert')) {
    return { kind: 'change', table, values, keepsEveryValue: KEEPS_EVERY_VALUE.test(text) };
  }
  return {
    kind: 'insert',
    table,
    rows: readInsertedRows(text.slice(write.index + write[0].length), parameters),
    canLoseItsKey: LEAVES_TAKEN_KEY_AND_TELLS.test(text),
  };
}

function selectMissedValues(
  { values, asksForList }: ReadStatement,
  { rows }: Answer,
): readonly string[] {
  const found = new Set(rows.flatMap((row) => Object.values(row).flatMap(listTexts)));
  if ([...found].every((cell) => SAYS_NOTHING_WAS_FOUND.has(cell))) return values;
  return values.filter((value) => asksForList && !found.has(value));
}

function addMissedRead(
  order: KeyOrder,
  tables: readonly string[],
  values: readonly string[],
): KeyOrder {
  const missed = { tables, values: new Set(values), workedOn: null };
  return { ...order, missedReads: [...order.missedReads, missed] };
}

export function addWork(order: KeyOrder, workedOn: string): KeyOrder {
  if (order.holdsKey) return order;
  return {
    ...order,
    missedReads: order.missedReads.map((read) => {
      const isOnKeyAlone = read.tables.every((table) => table === workedOn);
      return read.workedOn !== null || isOnKeyAlone ? read : { ...read, workedOn };
    }),
  };
}

function findMissedKey(
  { tables, values }: MissedRead,
  { table, rows }: InsertStatement,
  uniqueKeys: UniqueKeys,
): readonly string[] | undefined {
  if (!tables.includes(table)) return undefined;
  return rows
    .flatMap((row) => {
      const keys = uniqueKeys.get(table) ?? [...row.keys()].map((column) => [column]);
      return keys.filter((key) =>
        key.every((column) => {
          const inserted = row.get(column);
          if (inserted === undefined || inserted.length === 0) return false;
          return inserted.every((value) => values.has(value));
        }),
      );
    })
    .at(0);
}

export function addAnsweredStatement(
  order: KeyOrder,
  statement: Statement,
  answer: Answer,
  { uniqueKeys, requestKeyTables }: SchemaKeys,
): KeyOrder {
  if (statement.kind === 'read') {
    return addMissedRead(order, statement.tables, selectMissedValues(statement, answer));
  }
  if (statement.kind === 'change') {
    if (answer.count === 0) return addMissedRead(order, [statement.table], statement.values);
    return statement.keepsEveryValue ? order : addWork(order, statement.table);
  }
  const missedReads = order.missedReads.filter(
    (read) => findMissedKey(read, statement, uniqueKeys) === undefined,
  );
  const settled = { ...order, missedReads };
  if (answer.count === 0) return settled;
  const isRequestKey = requestKeyTables.has(statement.table) && statement.canLoseItsKey;
  return isRequestKey ? { ...settled, holdsKey: true } : addWork(settled, statement.table);
}

export class KeyTakenLastError extends Error {
  override readonly name = 'KeyTakenLastError';
  readonly code = 'KEY_TAKEN_LAST';
}

export function assertKeyTakenFirst(
  order: KeyOrder,
  statement: Statement,
  uniqueKeys: UniqueKeys,
): void {
  if (statement.kind !== 'insert') return;
  for (const read of order.missedReads) {
    const key = findMissedKey(read, statement, uniqueKeys);
    if (key === undefined || read.workedOn === null) continue;
    throw new KeyTakenLastError(
      `${statement.table} (${key.join(', ')}) was asked for a key it did not hold, then ${read.workedOn} was written, and only now is the key inserted: two sends of it at once both do the work. Insert the row first with onConflictDoNothing().returning(), write the rest only when it came back, then update the row with the answer. See docs/standards/04-backend-architecture.md.`,
    );
  }
}
