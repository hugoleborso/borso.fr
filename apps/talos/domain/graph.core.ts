import { ISO_DATE_PATTERN } from './todo.core';

export interface GraphRelation {
  readonly source: string;
  readonly relation: string;
  readonly target: string;
  readonly since: string;
  readonly until: string;
  readonly seen: string;
  readonly createdOn: string;
}

export type RelationPeriod = Pick<GraphRelation, 'since' | 'until'>;

export interface GraphNode {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly proximity?: number;
  readonly createdOn?: string;
}

export interface GraphEdge {
  readonly source: string;
  readonly target: string;
  readonly relation: string;
  readonly since?: string;
  readonly until?: string;
  readonly seen?: string;
  readonly createdOn?: string;
  readonly isClosed: boolean;
}

export interface Graph {
  readonly nodes: GraphNode[];
  readonly edges: GraphEdge[];
}

const APPROXIMATION_MARK_PATTERN = /^~+/;
const YEAR_LENGTH = 4;
const MONTH_LENGTH = 7;
const UNKNOWN_NODE_TYPE = 'inconnu';
const PATH_SEPARATOR = '/';

export function computeLowerBound(date: string): string {
  const bare = date.replace(APPROXIMATION_MARK_PATTERN, '');
  if (bare.length === YEAR_LENGTH) return `${bare}-01-01`;
  if (bare.length === MONTH_LENGTH) return `${bare}-01`;
  return bare;
}

export function computeUpperBound(date: string): string {
  const bare = date.replace(APPROXIMATION_MARK_PATTERN, '');
  if (bare.length === YEAR_LENGTH) return `${bare}-12-31`;
  if (bare.length === MONTH_LENGTH) return `${bare}-31`;
  return bare;
}

export function isPeriodOrdered(since: string, until: string): boolean {
  const [start, end] = [computeLowerBound(since), computeUpperBound(until)];
  return !ISO_DATE_PATTERN.test(start) || !ISO_DATE_PATTERN.test(end) || start <= end;
}

export function hasRelationStartedBy(relation: RelationPeriod, date: string): boolean {
  return computeLowerBound(relation.since) <= date;
}

export function isRelationClosedOn(relation: RelationPeriod, date: string | null): boolean {
  if (relation.until === '') return false;
  return date === null || computeUpperBound(relation.until) < date;
}

function projectEdge(relation: GraphRelation, date: string | null): GraphEdge {
  return {
    source: relation.source,
    target: relation.target,
    relation: relation.relation,
    ...(relation.since === '' ? {} : { since: relation.since }),
    ...(relation.until === '' ? {} : { until: relation.until }),
    ...(relation.seen === '' ? {} : { seen: relation.seen }),
    ...(relation.createdOn === '' ? {} : { createdOn: relation.createdOn }),
    isClosed: isRelationClosedOn(relation, date),
  };
}

function buildUnknownNode(id: string): GraphNode {
  return { id, title: id.slice(id.lastIndexOf(PATH_SEPARATOR) + 1), type: UNKNOWN_NODE_TYPE };
}

// @FollowsBlueprint core-projection
export function buildGraph(
  pages: readonly GraphNode[],
  relations: readonly GraphRelation[],
  date: string | null,
): Graph {
  const keptRelations =
    date === null
      ? relations
      : relations.filter((relation) => hasRelationStartedBy(relation, date));
  const knownIds = new Set(pages.map((page) => page.id));
  const endpoints = keptRelations.flatMap((relation) => [relation.source, relation.target]);
  const unknownIds = [...new Set(endpoints)].filter((id) => !knownIds.has(id));
  return {
    nodes: [...pages, ...unknownIds.map(buildUnknownNode)],
    edges: keptRelations.map((relation) => projectEdge(relation, date)),
  };
}
