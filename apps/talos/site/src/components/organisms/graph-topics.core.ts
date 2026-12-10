import type { ParseKeys, TOptions } from 'i18next';

export interface TopicGraphNode {
  readonly id: string;
  readonly title: string;
  readonly type: string;
}

export interface TopicGraphEdge {
  readonly source: string;
  readonly target: string;
}

export interface PeopleSummary {
  readonly key: ParseKeys;
  readonly values: TOptions;
}

const PERSON_TYPE = 'personne';
const NAMED_PEOPLE_LIMIT = 3;
const NAME_SEPARATOR = ', ';
const TRAILING_PARENTHESIS_PATTERN = / \(.*\)$/;

// @FollowsBlueprint core-view-projection
export function listTopicPeople(
  graph: { readonly nodes: readonly TopicGraphNode[]; readonly edges: readonly TopicGraphEdge[] },
  page: string,
): string[] {
  const linkedIds = new Set(
    graph.edges
      .filter((edge) => edge.source === page || edge.target === page)
      .map((edge) => (edge.source === page ? edge.target : edge.source)),
  );
  return graph.nodes
    .filter((node) => node.type === PERSON_TYPE && linkedIds.has(node.id))
    .map((node) => node.title.replace(TRAILING_PARENTHESIS_PATTERN, ''));
}

const LINE_SEPARATOR = ' · ';

export function joinTopicLine(
  weatherWords: string | null,
  people: string | null,
): string | undefined {
  const parts = [weatherWords, people].filter((part) => part !== null);
  return parts.length === 0 ? undefined : parts.join(LINE_SEPARATOR);
}

export function summarizePeople(titles: readonly string[]): PeopleSummary {
  if (titles.length === 0) return { key: 'graph.topics.no-people', values: {} };
  const names = titles.slice(0, NAMED_PEOPLE_LIMIT).join(NAME_SEPARATOR);
  const extra = titles.length - NAMED_PEOPLE_LIMIT;
  return extra > 0
    ? { key: 'graph.topics.people-more', values: { names, extra: String(extra) } }
    : { key: 'graph.topics.people', values: { names } };
}
