import { parseSync } from 'oxc-parser';
import type { LineRange } from './changed-statements.core.ts';

type SyntaxNode = Readonly<Record<string, unknown>>;

const WIRES: ReadonlySet<unknown> = new Set([
  'LogicalExpression',
  'BinaryExpression',
  'JSXAttribute',
  'ExpressionStatement',
]);

function isNode(value: unknown): value is SyntaxNode {
  return typeof value === 'object' && value !== null;
}

function isNodeEntry(entry: [string, unknown]): entry is [string, SyntaxNode] {
  return isNode(entry[1]);
}

function listNodes(
  parent: SyntaxNode,
  isListed: (role: string, node: SyntaxNode) => boolean,
): readonly SyntaxNode[] {
  return Object.entries(parent)
    .filter(isNodeEntry)
    .flatMap(([role, node]) => {
      const inside = listNodes(node, isListed);
      return isListed(role, node) ? [node, ...inside] : inside;
    });
}

// @FollowsBlueprint core-decision
export function widenToWires(
  path: string,
  source: string,
  changed: readonly LineRange[],
): readonly LineRange[] {
  const lineAt = (offset: unknown): number => source.slice(0, Number(offset)).split('\n').length;
  const toLines = ({ start, end }: SyntaxNode): LineRange => ({
    first: lineAt(start),
    last: lineAt(end),
  });
  const wires = listNodes(
    { program: parseSync(path, source).program },
    (role, { type }) => role === 'test' || WIRES.has(type),
  ).map((wire) => ({
    ...toLines(wire),
    bodies: listNodes(wire, (_role, { type }) => type === 'BlockStatement').map(toLines),
  }));
  return changed.map((range) => {
    const isInside = ({ first, last }: LineRange): boolean =>
      first < range.first && range.last < last;
    const touched = wires.filter(
      ({ first, last, bodies }) =>
        range.first <= last && range.last >= first && !bodies.some(isInside),
    );
    return {
      first: Math.min(range.first, ...touched.map(({ first }) => first)),
      last: Math.max(range.last, ...touched.map(({ last }) => last)),
    };
  });
}
