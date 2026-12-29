import { parseSync } from 'oxc-parser';
import type { LineRange } from './changed-statements.core.ts';

type SyntaxNode = Readonly<Record<string, unknown>>;

export type WireKind =
  | 'statement'
  | 'property'
  | 'attribute'
  | 'element'
  | 'value'
  | 'item'
  | 'link'
  | 'condition';

export interface Position {
  readonly line: number;
  readonly column: number;
}

export interface Wire {
  readonly kind: WireKind;
  readonly start: Position;
  readonly end: Position;
  readonly ownStart: Position;
}

export type OwnStarts = Readonly<Record<string, Position>>;

interface Place {
  readonly role: string;
  readonly parentType: unknown;
}

const STATEMENTS_WITH_AN_EFFECT: ReadonlySet<unknown> = new Set([
  'ExpressionStatement',
  'ThrowStatement',
]);
const ELEMENTS_WITH_CHILDREN: ReadonlySet<unknown> = new Set(['JSXElement', 'JSXFragment']);
const CALLS: ReadonlySet<unknown> = new Set(['CallExpression', 'NewExpression']);
const BRANCHINGS: ReadonlySet<unknown> = new Set(['IfStatement', 'ConditionalExpression']);
const ANSWERS_YES_OR_NO: ReadonlySet<unknown> = new Set([
  '&&',
  '||',
  '===',
  '!==',
  '==',
  '!=',
  '<',
  '<=',
  '>',
  '>=',
]);

function isNode(value: unknown): value is SyntaxNode {
  return typeof value === 'object' && value !== null;
}

function findLink({ type, callee }: SyntaxNode): SyntaxNode | null {
  if (type !== 'CallExpression' || !isNode(callee) || !isNode(callee.object)) return null;
  return CALLS.has(callee.object.type) && isNode(callee.property) ? callee.property : null;
}

function classify(node: SyntaxNode, { role, parentType }: Place): WireKind | null {
  if (STATEMENTS_WITH_AN_EFFECT.has(node.type)) return 'statement';
  if (node.type === 'ReturnStatement' && node.argument !== null) return 'statement';
  if (node.type === 'Property' && parentType === 'ObjectExpression') return 'property';
  if (node.type === 'JSXAttribute') return 'attribute';
  if (node.type === 'JSXElement' && ELEMENTS_WITH_CHILDREN.has(parentType)) return 'element';
  if (role === 'init' && parentType === 'VariableDeclarator') return 'value';
  if (parentType === 'ArrayExpression' && node.type !== 'SpreadElement') return 'item';
  if (role === 'test' && BRANCHINGS.has(parentType)) return 'condition';
  return ANSWERS_YES_OR_NO.has(node.operator) ? 'condition' : null;
}

function listOwnWires(
  node: SyntaxNode,
  place: Place,
  toPosition: (offset: unknown) => Position,
): readonly Wire[] {
  const kind = classify(node, place);
  const link = findLink(node);
  const range = { start: toPosition(node.start), end: toPosition(node.end) };
  return [
    ...(kind === null ? [] : [{ kind, ...range, ownStart: range.start }]),
    ...(link === null
      ? []
      : [{ kind: 'link', ...range, ownStart: toPosition(link.start) } as const]),
  ];
}

function listWiresInside(
  node: SyntaxNode,
  toPosition: (offset: unknown) => Position,
): readonly Wire[] {
  return Object.entries(node).flatMap(([role, children]) =>
    [children]
      .flat()
      .filter(isNode)
      .flatMap((child) => [
        ...listOwnWires(child, { role, parentType: node.type }, toPosition),
        ...listWiresInside(child, toPosition),
      ]),
  );
}

function isOn(line: number, { ownStart, end }: Wire): boolean {
  return line <= end.line && ownStart.line <= line;
}

function listLines({ first, last }: LineRange): readonly number[] {
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

// @FollowsBlueprint core-decision
export function listChangedWires(
  path: string,
  source: string,
  changed: readonly LineRange[],
): readonly Wire[] {
  const toPosition = (offset: unknown): Position => {
    const before = source.slice(0, Number(offset)).split('\n');
    return { line: before.length, column: String(before.at(-1)).length };
  };
  const { program } = parseSync(path, source, { preserveParens: false });
  const wires = listWiresInside({ program }, toPosition);
  const lines = changed.flatMap(listLines);
  const holdingALine = new Set(lines.map((line) => wires.findLast((wire) => isOn(line, wire))));
  return wires.filter((wire) => lines.includes(wire.ownStart.line) || holdingALine.has(wire));
}

export function composeWireKey({ kind, start, end }: Omit<Wire, 'ownStart'>): string {
  return `${kind} ${start.line}:${start.column}-${end.line}:${end.column}`;
}

export function indexOwnStarts(wires: readonly Wire[]): OwnStarts {
  return Object.fromEntries(wires.map((wire) => [composeWireKey(wire), wire.ownStart]));
}
