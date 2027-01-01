export type UniqueKeys = ReadonlyMap<string, readonly (readonly string[])[]>;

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
  if (value === null || value === undefined) return [];
  if (Array.isArray(value)) return value.flatMap(listTexts);
  if (typeof value === 'string') return [value];
  const isWrittenAsText =
    typeof value === 'number' || typeof value === 'bigint' || typeof value === 'boolean';
  return [isWrittenAsText ? String(value) : 'an object'];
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

function splitRows(values: string): string[][] {
  const rows: string[][] = [];
  let cells = [''];
  let depth = 0;
  for (const [token] of values.matchAll(VALUES_TOKEN)) {
    if (token === '(') depth += 1;
    if (token === '(' && depth === 1) {
      cells = [''];
      rows.push(cells);
    } else if (token === ',' && depth === 1) {
      cells.push('');
    } else {
      cells.push(`${String(cells.pop())}${token}`);
    }
    if (token === ')') depth -= 1;
    else if (depth === 0 && /\S/u.test(token) && token !== ',') return rows;
  }
  return rows;
}

function readInsertedRows(afterTable: string, parameters: readonly unknown[]): InsertedRow[] {
  const [head, names = ''] = INSERTED_COLUMNS.exec(afterTable) ?? [''];
  const columns = names.split(',').map((name) => name.trim().replaceAll('"', ''));
  const source = afterTable.slice(head.length);
  const isSelected = !INSERTED_VALUES.test(source);
  const rows = isSelected ? [[source]] : splitRows(source.replace(INSERTED_VALUES, ''));
  return rows.map(
    (cells) =>
      new Map(
        columns.map((column, position) => [
          column,
          listParameters(String(cells[isSelected ? 0 : position]), parameters),
        ]),
      ),
  );
}

export function readStatement(text: string, sentParameters: unknown): Statement {
  const parameters: readonly unknown[] = Array.isArray(sentParameters) ? sentParameters : [];
  const write = WRITE.exec(text);
  const values = listParameters(text, parameters);
  if (write === null) {
    const tables = [...text.matchAll(READ_TABLES)].map(([, table = '']) => table);
    return { kind: 'read', tables, values, asksForList: ASKS_FOR_LIST.test(text) };
  }
  const [head, verb = '', table = ''] = write;
  if (!verb.toLowerCase().startsWith('insert')) {
    return { kind: 'change', table, values, keepsEveryValue: KEEPS_EVERY_VALUE.test(text) };
  }
  return {
    kind: 'insert',
    table,
    rows: readInsertedRows(text.slice(write.index + head.length), parameters),
    canLoseItsKey: LEAVES_TAKEN_KEY_AND_TELLS.test(text),
  };
}

function selectMissedValues(
  { values, asksForList }: ReadStatement,
  { rows }: Answer,
): readonly string[] {
  if (rows.length > 1 && !asksForList) return [];
  const found = new Set(rows.flatMap((row) => Object.values(row).flatMap(listTexts)));
  if ([...found].every((cell) => SAYS_NOTHING_WAS_FOUND.has(cell))) return values;
  return asksForList ? values.filter((value) => !found.has(value)) : [];
}

function addMissedRead(
  order: KeyOrder,
  tables: readonly string[],
  values: readonly string[],
): KeyOrder {
  if (values.length === 0) return order;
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
          const inserted = row.get(column) ?? [];
          return inserted.length > 0 && inserted.every((value) => values.has(value));
        }),
      );
    })
    .at(0);
}

export function addAnsweredStatement(
  order: KeyOrder,
  statement: Statement,
  answer: Answer,
  uniqueKeys: UniqueKeys,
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
  return statement.canLoseItsKey
    ? { ...settled, holdsKey: true }
    : addWork(settled, statement.table);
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
