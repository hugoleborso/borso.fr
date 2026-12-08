import { addDaysToIsoDay } from '../../lib/calendar-day.utils';

export interface WeekNode {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly createdOn?: string;
}

export interface WeekEdge {
  readonly source: string;
  readonly target: string;
  readonly relation: string;
  readonly createdOn?: string;
}

export interface NewPage<Node extends WeekNode> {
  readonly day: string;
  readonly node: Node;
}

export interface NewLink<Edge extends WeekEdge> {
  readonly day: string;
  readonly edge: Edge;
  readonly sourceTitle: string;
  readonly targetTitle: string;
}

export interface WeekChanges<Node extends WeekNode, Edge extends WeekEdge> {
  readonly pages: readonly NewPage<Node>[];
  readonly links: readonly NewLink<Edge>[];
}

const WEEK_WINDOW_DAYS = 7;

function compareNewestFirst(left: { readonly day: string }, right: { readonly day: string }) {
  return right.day.localeCompare(left.day);
}

function hasCreatedOn<Item extends { readonly createdOn?: string }>(
  item: Item,
): item is Item & { readonly createdOn: string } {
  return item.createdOn !== undefined;
}

// @FollowsBlueprint core-view-projection
export function projectWeekChanges<Node extends WeekNode, Edge extends WeekEdge>(
  graph: { readonly nodes: readonly Node[]; readonly edges: readonly Edge[] },
  today: string,
): WeekChanges<Node, Edge> {
  const windowStart = addDaysToIsoDay(today, 1 - WEEK_WINDOW_DAYS);
  const isInWindow = (day: string): boolean => day >= windowStart && day <= today;
  const titleById = new Map(graph.nodes.map((node) => [node.id, node.title]));
  return {
    pages: graph.nodes
      .filter(hasCreatedOn)
      .filter((node) => isInWindow(node.createdOn))
      .map((node) => ({ day: node.createdOn, node }))
      .toSorted(compareNewestFirst),
    links: graph.edges
      .filter(hasCreatedOn)
      .filter((edge) => isInWindow(edge.createdOn))
      .map((edge) => ({
        day: edge.createdOn,
        edge,
        sourceTitle: titleById.get(edge.source) ?? edge.source,
        targetTitle: titleById.get(edge.target) ?? edge.target,
      }))
      .toSorted(compareNewestFirst),
  };
}
