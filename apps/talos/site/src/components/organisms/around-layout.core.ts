import { foldForSearch } from '@domain/search.core';
import type { ParseKeys } from 'i18next';
import { describeDateLine, selectDateLine, type Translate } from './graph-dates.core';
import { selectRoleText } from './graph-roles.core';

export interface AroundNode {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly proximity?: number;
}

export interface AroundEdge {
  readonly source: string;
  readonly target: string;
  readonly relation: string;
  readonly since?: string;
  readonly until?: string;
  readonly isClosed: boolean;
}

export interface AroundGraph {
  readonly nodes: readonly AroundNode[];
  readonly edges: readonly AroundEdge[];
}

export type CentreChoice =
  | { readonly kind: 'empty' }
  | { readonly kind: 'missing' }
  | { readonly kind: 'found'; readonly id: string };

export interface Neighbour {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly role: string;
  readonly dateLine: string;
  readonly isClosed: boolean;
  readonly closeness: number | null;
  readonly degree: number;
}

export interface RoleGroup {
  readonly role: string;
  readonly neighbours: readonly Neighbour[];
}

const OWNER_TYPE = 'moi';
const MAP_TYPE = 'carte';
const UNKNOWN_TYPE = 'inconnu';
const ROLE_SEPARATOR = ', ';

// @FollowsBlueprint core-view-projection
export function countLinks(edges: readonly AroundEdge[]): Map<string, number> {
  const degrees = new Map<string, number>();
  for (const edge of edges) {
    degrees.set(edge.source, (degrees.get(edge.source) ?? 0) + 1);
    degrees.set(edge.target, (degrees.get(edge.target) ?? 0) + 1);
  }
  return degrees;
}

function compareMostLinked(
  degrees: ReadonlyMap<string, number>,
): (left: AroundNode, right: AroundNode) => number {
  return (left, right) => (degrees.get(right.id) ?? 0) - (degrees.get(left.id) ?? 0);
}

export function selectCentre(
  graph: AroundGraph,
  focus: string | null,
  degrees: ReadonlyMap<string, number>,
): CentreChoice {
  if (focus !== null) {
    return graph.nodes.some((node) => node.id === focus)
      ? { kind: 'found', id: focus }
      : { kind: 'missing' };
  }
  const owner = graph.nodes.find((node) => node.type === OWNER_TYPE);
  const centre = owner ?? graph.nodes.toSorted(compareMostLinked(degrees)).at(0);
  return centre === undefined ? { kind: 'empty' } : { kind: 'found', id: centre.id };
}

export function readCentreId(choice: CentreChoice): string | null {
  return choice.kind === 'found' ? choice.id : null;
}

const CENTRE_NOTICE_KEY: Readonly<Record<CentreChoice['kind'], ParseKeys | null>> = {
  found: null,
  empty: 'graph.around.empty',
  missing: 'graph.around.missing',
};

export function selectCentreNoticeKey(choice: CentreChoice): ParseKeys | null {
  return CENTRE_NOTICE_KEY[choice.kind];
}

export function listSearchTitles(
  nodes: readonly AroundNode[],
  degrees: ReadonlyMap<string, number>,
): string[] {
  return nodes
    .filter((node) => node.type !== MAP_TYPE)
    .toSorted(compareMostLinked(degrees))
    .map((node) => node.title);
}

export function findExactTitle(nodes: readonly AroundNode[], text: string): string | null {
  const folded = foldForSearch(text.trim());
  return nodes.find((node) => foldForSearch(node.title) === folded)?.id ?? null;
}

const SUGGESTION_INPUT_TYPE = 'insertReplacementText';

export function isSuggestionPick(event: Event): boolean {
  return !(event instanceof InputEvent) || event.inputType === SUGGESTION_INPUT_TYPE;
}

export function matchSearch(
  nodes: readonly AroundNode[],
  text: string,
  degrees: ReadonlyMap<string, number>,
): string | null {
  const folded = foldForSearch(text.trim());
  if (folded === '') return null;
  return (
    findExactTitle(nodes, text) ??
    nodes
      .filter((node) => foldForSearch(node.title).includes(folded))
      .toSorted(compareMostLinked(degrees))
      .at(0)?.id ??
    null
  );
}

interface NeighbourLink {
  readonly role: string;
  readonly dateLine: string;
  readonly isClosed: boolean;
}

export function listNeighbours(
  graph: AroundGraph,
  centreId: string | null,
  degrees: ReadonlyMap<string, number>,
  translate: Translate,
  locale: string,
): Neighbour[] {
  const linksByNeighbour = new Map<string, NeighbourLink[]>();
  for (const edge of graph.edges) {
    const isCentreSource = edge.source === centreId;
    const isCentreTarget = edge.target === centreId;
    if (isCentreSource === isCentreTarget) continue;
    const otherId = isCentreSource ? edge.target : edge.source;
    const links = linksByNeighbour.get(otherId) ?? [];
    links.push({
      role: selectRoleText(edge.relation, isCentreSource, translate),
      dateLine: describeDateLine(selectDateLine(edge), translate, locale),
      isClosed: edge.isClosed,
    });
    linksByNeighbour.set(otherId, links);
  }
  const nodeById = new Map(graph.nodes.map((node) => [node.id, node]));
  return [...linksByNeighbour].map(([id, links]) => {
    const node = nodeById.get(id);
    return {
      id,
      title: node?.title ?? id,
      type: node?.type ?? UNKNOWN_TYPE,
      role: [...new Set(links.map((link) => link.role))].join(ROLE_SEPARATOR),
      dateLine: links.map((link) => link.dateLine).find((line) => line !== '') ?? '',
      isClosed: links.every((link) => link.isClosed),
      closeness: node?.proximity ?? null,
      degree: degrees.get(id) ?? 0,
    };
  });
}

export interface AroundProjection {
  readonly degrees: ReadonlyMap<string, number>;
  readonly centre: CentreChoice;
  readonly centreId: string | null;
  readonly neighbours: readonly Neighbour[];
  readonly neighbourById: ReadonlyMap<string, Neighbour>;
}

export function projectAround(
  graph: AroundGraph,
  focus: string | null,
  translate: Translate,
  locale: string,
): AroundProjection {
  const degrees = countLinks(graph.edges);
  const centre = selectCentre(graph, focus, degrees);
  const centreId = readCentreId(centre);
  const neighbours = listNeighbours(graph, centreId, degrees, translate, locale);
  return {
    degrees,
    centre,
    centreId,
    neighbours,
    neighbourById: new Map(neighbours.map((neighbour) => [neighbour.id, neighbour])),
  };
}

export function groupByRole(neighbours: readonly Neighbour[]): RoleGroup[] {
  const groups = new Map<string, Neighbour[]>();
  for (const neighbour of neighbours) {
    groups.set(neighbour.role, [...(groups.get(neighbour.role) ?? []), neighbour]);
  }
  return [...groups]
    .map(([role, members]) => ({ role, neighbours: members }))
    .toSorted((left, right) => right.neighbours.length - left.neighbours.length);
}

export function listLegendKinds(
  nodes: readonly AroundNode[],
  centreId: string | null,
  shownIds: ReadonlySet<string>,
): string[] {
  const kinds = nodes
    .filter((node) => node.id === centreId || shownIds.has(node.id))
    .map((node) => node.type);
  return [...new Set(kinds)];
}
