import {
  listChildren,
  type ParsedSource,
  parseSource,
  readLineNumber,
  type SyntaxNode,
} from '../architecture/syntax-tree.ts';

const KEY_COLUMN = 'primaryKey';
const COMPARES_A_COLUMN = new Set(['eq', 'inArray']);
const WRITES_A_TABLE = new Set(['insert', 'update', 'delete']);
const RUNS_THE_HANDLER_BEHIND = 'next';
const ENDS_AN_EXPRESSION = new Set([
  'VariableDeclarator',
  'ExpressionStatement',
  'ReturnStatement',
  'IfStatement',
  'ArrowFunctionExpression',
]);
const HOLDS_ROUTES = /\.controller\.ts$/u;

export interface SourceFile {
  readonly path: string;
  readonly text: string;
}

export interface KeyWrittenLast {
  readonly path: string;
  readonly line: number;
  readonly functionName: string;
  readonly table: string;
}

interface Effect {
  readonly kind: 'asks-key' | 'inserts' | 'works';
  readonly on: string;
}

interface Range {
  readonly from: number;
  readonly to: number;
}

type Step = { readonly start: number; readonly runsWhenUnknown: readonly Range[] } & (
  | { readonly calls: string }
  | { readonly effect: Effect }
);

interface ApiFunction {
  readonly name: string;
  readonly path: string;
  readonly source: ParsedSource;
  readonly steps: readonly Step[];
}

type KeysByTable = ReadonlyMap<string, readonly string[]>;

function listDescendants(node: SyntaxNode): SyntaxNode[] {
  return [node, ...listChildren(node).flatMap(listDescendants)];
}

function isNamedFunction(node: SyntaxNode): boolean {
  if (node.type === 'FunctionDeclaration') return true;
  return node.type === 'VariableDeclarator' && node.init?.type === 'ArrowFunctionExpression';
}

function listOwnDescendants(node: SyntaxNode): SyntaxNode[] {
  const own = listChildren(node).filter((child) => !isNamedFunction(child));
  return [node, ...own.flatMap(listOwnDescendants)];
}

function readMemberName(node: SyntaxNode): string | null {
  if (node.type !== 'MemberExpression' || node.property.type !== 'Identifier') return null;
  return node.property.name;
}

function readCalledName(node: SyntaxNode): string | null {
  if (node.type !== 'CallExpression') return null;
  return node.callee.type === 'Identifier' ? node.callee.name : readMemberName(node.callee);
}

function listArguments(node: SyntaxNode): SyntaxNode[] {
  return node.type === 'CallExpression' ? node.arguments : [];
}

function readTableName(node: SyntaxNode): string | null {
  const [argument] = listArguments(node);
  if (argument?.type === 'Identifier') return argument.name;
  return argument === undefined ? null : readMemberName(argument);
}

function listKeyColumns(table: SyntaxNode): string[] {
  const nodes = listDescendants(table);
  const inline = nodes.flatMap((node) => {
    if (node.type !== 'Property' || node.key.type !== 'Identifier') return [];
    if (node.value.type !== 'CallExpression') return [];
    const isKey = listDescendants(node.value).some((inner) => readCalledName(inner) === KEY_COLUMN);
    return isKey ? [node.key.name] : [];
  });
  const composite = nodes
    .filter((node) => readCalledName(node) === KEY_COLUMN)
    .flatMap(listArguments)
    .flatMap(listDescendants)
    .flatMap((node) => readMemberName(node) ?? []);
  return [...new Set([...inline, ...composite])];
}

function mapKeysByTable(sources: readonly ParsedSource[]): KeysByTable {
  return new Map(
    sources
      .flatMap(({ program }) => listDescendants(program))
      .flatMap((node): [string, string[]][] => {
        if (node.type !== 'VariableDeclarator' || node.id.type !== 'Identifier') return [];
        if (node.init === null || readCalledName(node.init) !== 'pgTable') return [];
        const keys = listKeyColumns(node.init);
        return keys.length === 0 ? [] : [[node.id.name, keys]];
      }),
  );
}

function readColumn(node: SyntaxNode | undefined): { table: string; column: string } | null {
  if (node?.type !== 'MemberExpression' || node.object.type !== 'Identifier') return null;
  const column = readMemberName(node);
  return column === null ? null : { table: node.object.name, column };
}

function isAskedByKey(body: SyntaxNode, table: string, keysByTable: KeysByTable): boolean {
  const compared = new Set(
    listDescendants(body)
      .filter((node) => COMPARES_A_COLUMN.has(readCalledName(node) ?? ''))
      .flatMap((node) => {
        const [left, right] = listArguments(node);
        const isJoin = keysByTable.has(readColumn(right)?.table ?? '');
        const asked = isJoin ? null : readColumn(left);
        return asked?.table === table ? [asked.column] : [];
      }),
  );
  return (keysByTable.get(table) ?? []).every((key) => compared.has(key));
}

function readBoundName(source: ParsedSource, call: SyntaxNode): string | null {
  let node: SyntaxNode | undefined = call;
  while (node !== undefined && !ENDS_AN_EXPRESSION.has(node.type)) node = source.parentOf.get(node);
  return node?.type === 'VariableDeclarator' && node.id.type === 'Identifier' ? node.id.name : null;
}

function isMentioned(name: string, node: SyntaxNode): boolean {
  return listDescendants(node).some((inner) => inner.type === 'Identifier' && inner.name === name);
}

function listRunsOfAnUnknownKey(body: SyntaxNode, name: string, asked: number): Range[] {
  return listDescendants(body).flatMap((node) => {
    if (node.type !== 'IfStatement' || node.start < asked || !isMentioned(name, node.test)) {
      return [];
    }
    const { start, end } = node.consequent;
    const isAnswered = listDescendants(node.consequent).some(
      (inner) => inner.type === 'ReturnStatement' && isMentioned(name, inner),
    );
    return [isAnswered ? { from: end, to: body.end } : { from: start, to: end }];
  });
}

function readAction(
  body: SyntaxNode,
  keysByTable: KeysByTable,
  node: SyntaxNode,
): { readonly calls: string } | { readonly effect: Effect } | null {
  const calls = readCalledName(node);
  if (calls === null) return null;
  if (calls === RUNS_THE_HANDLER_BEHIND) return { effect: { kind: 'works', on: calls } };
  const table = readTableName(node);
  if (table === null || !keysByTable.has(table)) return { calls };
  if (calls === 'from' && isAskedByKey(body, table, keysByTable))
    return { effect: { kind: 'asks-key', on: table } };
  if (!WRITES_A_TABLE.has(calls)) return { calls };
  return { effect: { kind: calls === 'insert' ? 'inserts' : 'works', on: table } };
}

function listSteps(source: ParsedSource, body: SyntaxNode, keysByTable: KeysByTable): Step[] {
  return listOwnDescendants(body)
    .flatMap((node): Step[] => {
      if (node.type !== 'CallExpression') return [];
      const action = readAction(body, keysByTable, node);
      const start = node.callee.end;
      const name = readBoundName(source, node);
      const runsWhenUnknown = name === null ? [] : listRunsOfAnUnknownKey(body, name, start);
      const called = action === null ? [] : [{ ...action, start, runsWhenUnknown }];
      const handedOver = node.arguments.flatMap((argument) =>
        argument.type === 'Identifier'
          ? [{ calls: argument.name, start: argument.start, runsWhenUnknown: [] }]
          : [],
      );
      return [...called, ...handedOver];
    })
    .toSorted((left, right) => left.start - right.start);
}

function readFunctionName(source: ParsedSource, node: SyntaxNode): string | null {
  if (node.type === 'FunctionDeclaration') return node.id?.name ?? null;
  if (node.type !== 'ArrowFunctionExpression') return null;
  const parent = source.parentOf.get(node);
  if (parent?.type === 'VariableDeclarator' && parent.id.type === 'Identifier')
    return parent.id.name;
  return null;
}

function listFunctions(path: string, source: ParsedSource, keys: KeysByTable): ApiFunction[] {
  const nodes = listDescendants(source.program);
  const build = (name: string, node: SyntaxNode): ApiFunction => ({
    name,
    path,
    source,
    steps: listSteps(source, node, keys),
  });
  if (HOLDS_ROUTES.test(path)) {
    return nodes.flatMap((node) => {
      const isHandler =
        node.type === 'ArrowFunctionExpression' &&
        source.parentOf.get(node)?.type === 'CallExpression';
      return isHandler ? [build('the route', node)] : [];
    });
  }
  return nodes.flatMap((node) => {
    const name = readFunctionName(source, node);
    return name === null ? [] : [build(name, node)];
  });
}

function keepFirstAndLast(effects: readonly Effect[]): Effect[] {
  const names = effects.map(({ kind, on }) => `${kind} ${on}`);
  return effects.filter(
    (_effect, index) =>
      names.indexOf(names[index] ?? '') === index ||
      names.lastIndexOf(names[index] ?? '') === index,
  );
}

function createEffectReader(functions: readonly ApiFunction[]) {
  const byName = Map.groupBy(functions, ({ name }) => name);
  const known = new Map<ApiFunction, readonly Effect[]>();
  const readEffectsOf = (one: ApiFunction): readonly Effect[] => {
    const seen = known.get(one);
    if (seen !== undefined) return seen;
    known.set(one, []);
    const effects = keepFirstAndLast(one.steps.flatMap((step) => readEffectsOfStep(one, step)));
    known.set(one, effects);
    return effects;
  };
  const readEffectsOfStep = (caller: ApiFunction, step: Step): readonly Effect[] => {
    if ('effect' in step) return [step.effect];
    const candidates = byName.get(step.calls) ?? [];
    const called = candidates.find(({ path }) => path === caller.path) ?? candidates[0];
    return called === undefined ? [] : readEffectsOf(called);
  };
  return readEffectsOfStep;
}

interface PlacedEffect extends Effect {
  readonly start: number;
}

function findKeyWrittenLast(
  effects: readonly PlacedEffect[],
  table: string,
): PlacedEffect | undefined {
  const written = effects.findIndex(({ kind, on }) => kind === 'inserts' && on === table);
  const isLast = effects
    .slice(0, Math.max(written, 0))
    .some(({ kind, on }) => kind !== 'asks-key' && on !== table);
  return isLast ? effects[written] : undefined;
}

// @FollowsBlueprint core-projection
export function listKeysWrittenLast(files: readonly SourceFile[]): KeyWrittenLast[] {
  const parsed = files.map(({ path, text }) => ({ path, source: parseSource(path, text) }));
  const keysByTable = mapKeysByTable(parsed.map(({ source }) => source));
  const functions = parsed.flatMap(({ path, source }) => listFunctions(path, source, keysByTable));
  const readEffectsOfStep = createEffectReader(functions);
  return functions.flatMap((one) =>
    one.steps.flatMap((asking) => {
      const tables = readEffectsOfStep(one, asking).filter(({ kind }) => kind === 'asks-key');
      return asking.runsWhenUnknown.flatMap(({ from, to }) => {
        const ran = one.steps
          .filter(({ start }) => start > from && start < to)
          .flatMap((step) =>
            readEffectsOfStep(one, step).map((effect) => ({ ...effect, start: step.start })),
          );
        return tables.flatMap(({ on: table }) => {
          const late = findKeyWrittenLast(ran, table);
          if (late === undefined) return [];
          const line = readLineNumber(one.source, late.start);
          return [{ path: one.path, line, functionName: one.name, table }];
        });
      });
    }),
  );
}
