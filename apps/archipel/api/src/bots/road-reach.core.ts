import type { Board, EdgeId, VertexId } from '@domain/board/board.types';
import { requireEdge, requireVertex } from '@domain/board/board-graph.core';
import { listRivalDefenderVertices } from '@domain/cities/cities-access.core';
import type { SeatIndex } from '@domain/game-settings.types';
import { listShipEdges } from '@domain/sea/sea-access.core';
import type { SeatView } from '@domain/views/seat-view.types';

export interface Network {
  readonly board: Board;
  readonly corners: ReadonlySet<VertexId>;
  readonly own: ReadonlySet<EdgeId>;
  readonly taken: ReadonlySet<EdgeId>;
  readonly blocked: ReadonlySet<VertexId>;
}

export function listLinkEdges(view: SeatView, seat: SeatIndex): EdgeId[] {
  const roads = view.roads.filter((road) => road.seat === seat).map((road) => road.edge);
  return [...roads, ...listShipEdges(view, seat)];
}

// @FollowsBlueprint core-projection
export function readNetwork(view: SeatView, seat: SeatIndex): Network {
  const own = listLinkEdges(view, seat);
  const listCorners = (isOwn: boolean): VertexId[] =>
    view.buildings
      .filter((building) => (building.seat === seat) === isOwn)
      .map((building) => building.vertex);
  return {
    board: view.board,
    corners: new Set([
      ...listCorners(true),
      ...own.flatMap((edge) => requireEdge(view.board, edge).vertices),
    ]),
    own: new Set(own),
    taken: new Set(view.seats.flatMap((current) => listLinkEdges(view, current.seat))),
    blocked: new Set([...listCorners(false), ...listRivalDefenderVertices(view, seat)]),
  };
}

function readFarEnd(board: Board, edge: EdgeId, vertex: VertexId): VertexId {
  const [first, second] = requireEdge(board, edge).vertices;
  return first === vertex ? second : first;
}

export function measureLinksToVertices(
  network: Network,
  most: number,
): ReadonlyMap<VertexId, number> {
  const { board, corners, taken, blocked } = network;
  const start = new Map([...corners].map((vertex) => [vertex, 0]));
  return Array.from({ length: most }, (_, index) => index + 1).reduce<Map<VertexId, number>>(
    (reached, links) => {
      const next = [...reached.keys()]
        .filter((vertex) => !blocked.has(vertex))
        .flatMap((vertex) =>
          requireVertex(board, vertex)
            .edges.filter((edge) => !taken.has(edge))
            .map((edge) => readFarEnd(board, edge, vertex)),
        );
      return new Map([...next.map((vertex) => [vertex, links] as const), ...reached]);
    },
    start,
  );
}

interface Walk {
  readonly vertex: VertexId;
  readonly used: ReadonlySet<EdgeId>;
  readonly links: number;
}

function canWalkOn(network: Network, walk: Walk, length: number): boolean {
  const { board, own, taken, blocked } = network;
  if (walk.used.size === length) return true;
  if (walk.used.size > 0 && blocked.has(walk.vertex)) return false;
  return requireVertex(board, walk.vertex).edges.some((edge) => {
    const links = own.has(edge) ? walk.links : walk.links - 1;
    if (walk.used.has(edge) || links < 0 || (taken.has(edge) && !own.has(edge))) return false;
    const vertex = readFarEnd(board, edge, walk.vertex);
    return canWalkOn(network, { vertex, used: new Set([...walk.used, edge]), links }, length);
  });
}

export function findFewestLinksToLength(
  network: Network,
  length: number,
  most: number,
): number | null {
  const starts = [...measureLinksToVertices(network, most).keys()];
  const counts = Array.from({ length: most + 1 }, (_, links) => links);
  // Stryker disable next-line MethodExpression,ConditionalExpression: equivalent mutant, since no line is longer than its own and new links together, so a count left in only costs time
  const enough = counts.filter((links) => network.own.size + links >= length);
  const fewest = enough.find((links) =>
    starts.some((vertex) => canWalkOn(network, { vertex, used: new Set(), links }, length)),
  );
  return fewest ?? null;
}
