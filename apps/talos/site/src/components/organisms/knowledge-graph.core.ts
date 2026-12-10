import type { ParseKeys } from 'i18next';

export type NodeColorToken =
  | 'node-person'
  | 'node-organization'
  | 'node-project'
  | 'node-domain'
  | 'node-concept'
  | 'node-commitment'
  | 'node-objective'
  | 'node-meeting'
  | 'ink-faint';

const NODE_COLOR_TOKEN_BY_TYPE: Readonly<Record<string, NodeColorToken>> = {
  moi: 'node-person',
  personne: 'node-person',
  organisation: 'node-organization',
  projet: 'node-project',
  domaine: 'node-domain',
  concept: 'node-concept',
  engagement: 'node-commitment',
  objectif: 'node-objective',
  reunion: 'node-meeting',
};

// @FollowsBlueprint core-view-projection
export function selectNodeColorToken(type: string): NodeColorToken {
  return NODE_COLOR_TOKEN_BY_TYPE[type] ?? 'ink-faint';
}

export function selectNodeColorVariable(type: string): string {
  return `--color-${selectNodeColorToken(type)}`;
}

const NODE_TYPE_LABEL_KEY: Readonly<Record<string, ParseKeys>> = {
  moi: 'graph.type.moi',
  personne: 'graph.type.person',
  organisation: 'graph.type.organisation',
  projet: 'graph.type.project',
  domaine: 'graph.type.domain',
  concept: 'graph.type.concept',
  engagement: 'graph.type.commitment',
  objectif: 'graph.type.objective',
  carte: 'graph.type.map',
  reunion: 'graph.type.meeting',
};

export function selectNodeTypeLabelKey(type: string): ParseKeys {
  return NODE_TYPE_LABEL_KEY[type] ?? 'graph.type.other';
}

export function selectLinkColorVariable(isClosed: boolean): string {
  return isClosed ? '--color-ink-faint' : '--color-ink';
}
