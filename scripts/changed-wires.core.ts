import { parseSync } from 'oxc-parser';
import type { LineRange } from './changed-statements.core.ts';

type SyntaxNode = Readonly<Record<string, unknown>>;

const FUNCTIONS: ReadonlySet<unknown> = new Set(['ArrowFunctionExpression', 'FunctionExpression']);

function isNode(value: unknown): value is SyntaxNode {
  return typeof value === 'object' && value !== null;
}

function readType(value: unknown): unknown {
  return isNode(value) ? value.type : undefined;
}

function isWire(role: string, { type, value }: SyntaxNode): boolean {
  if (role === 'test' || type === 'LogicalExpression' || type === 'BinaryExpression') return true;
  if (type !== 'JSXAttribute') return false;
  return !FUNCTIONS.has(readType(isNode(value) && value.expression));
}

function isNodeEntry(entry: [string, unknown]): entry is [string, SyntaxNode] {
  return isNode(entry[1]);
}

function listWires(parent: SyntaxNode): readonly SyntaxNode[] {
  return Object.entries(parent)
    .filter(isNodeEntry)
    .flatMap(([role, node]) => {
      const inside = listWires(node);
      return isWire(role, node) ? [node, ...inside] : inside;
    });
}

// @FollowsBlueprint core-decision
export function widenToWires(
  path: string,
  source: string,
  changed: readonly LineRange[],
): readonly LineRange[] {
  const lineAt = (offset: unknown): number => source.slice(0, Number(offset)).split('\n').length;
  const wires = listWires({ program: parseSync(path, source).program }).map(({ start, end }) => ({
    first: lineAt(start),
    last: lineAt(end),
  }));
  return changed.map((range) => {
    const touched = wires.filter(({ first, last }) => range.first <= last && range.last >= first);
    return {
      first: Math.min(range.first, ...touched.map(({ first }) => first)),
      last: Math.max(range.last, ...touched.map(({ last }) => last)),
    };
  });
}
