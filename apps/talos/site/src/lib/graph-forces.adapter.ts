import type ForceGraph from 'force-graph';
import type { PlacedNeighbour } from '../components/organisms/around-placement.core';
import {
  type ClearZone,
  computeClearingPush,
  isConfigurableChargeForce,
  isConfigurableLinkForce,
  readEndId,
  selectPinnedPosition,
} from './graph-forces.core';

export type { ClearZone } from './graph-forces.core';

export interface DrawnNode {
  readonly id: string;
  readonly title: string;
  readonly type: string;
  readonly proximity?: number;
  x?: number;
  y?: number;
  fx?: number | undefined;
  fy?: number | undefined;
  vx?: number;
  vy?: number;
}

export interface DrawnLink {
  source: string | DrawnNode;
  target: string | DrawnNode;
  readonly relation: string;
  readonly isClosed: boolean;
}

export type GraphInstance = ForceGraph<DrawnNode, DrawnLink>;

export type ClearingForce = ((alpha: number) => void) & {
  initialize: (nodes: DrawnNode[]) => void;
};

export interface ForceHost {
  d3Force(name: string, force?: ClearingForce | null): unknown;
}

const CHARGE_STRENGTH = -22;
const LINK_DISTANCE = 26;

// @FollowsBlueprint injected-storage-slice
export function buildClearingForce(readZone: () => ClearZone): ClearingForce {
  let drawnNodes: DrawnNode[] = [];
  const pushOutOfZone = (alpha: number): void => {
    const zone = readZone();
    for (const node of drawnNodes) {
      const push = computeClearingPush(node, zone, alpha);
      node.vx = (node.vx ?? 0) + push.vx;
      node.vy = (node.vy ?? 0) + push.vy;
    }
  };
  return Object.assign(pushOutOfZone, {
    initialize: (initialNodes: DrawnNode[]) => {
      drawnNodes = initialNodes;
    },
  });
}

function softenCharge(host: ForceHost): void {
  const chargeForce = host.d3Force('charge');
  if (!isConfigurableChargeForce(chargeForce)) return;
  chargeForce.strength(CHARGE_STRENGTH);
}

function shortenLinks(host: ForceHost): void {
  const linkForce = host.d3Force('link');
  if (!isConfigurableLinkForce(linkForce)) return;
  linkForce.distance(LINK_DISTANCE);
}

export function arrangeAroundCentre(host: ForceHost, readZone: () => ClearZone): void {
  softenCharge(host);
  shortenLinks(host);
  host.d3Force('clear', buildClearingForce(readZone));
}

export function readLinkEnds(link: DrawnLink): {
  readonly source: string;
  readonly target: string;
  readonly isClosed: boolean;
} {
  return {
    source: readEndId(link.source),
    target: readEndId(link.target),
    isClosed: link.isClosed,
  };
}

export function pinNeighbours(
  nodes: readonly DrawnNode[],
  centreId: string | null,
  placed: readonly PlacedNeighbour[],
): void {
  const placeById = new Map(placed.map((neighbour) => [neighbour.id, neighbour]));
  for (const node of nodes) Object.assign(node, selectPinnedPosition(node, centreId, placeById));
}
