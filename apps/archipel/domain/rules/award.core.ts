import type { EdgeId, VertexId } from '../board/board.types';
import { requireEdge, requireVertex } from '../board/board-graph.core';
import { listRivalDefenderVertices } from '../cities/cities-access.core';
import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { listShipEdges } from '../sea/sea-access.core';
import { requireSeat } from './game-access.core';
import type { PlacementTable } from './placement.core';

export const LONGEST_ROAD_MINIMUM = 5;
export const LARGEST_ARMY_MINIMUM = 3;

function measureFrom(
  state: PlacementTable,
  ownEdges: ReadonlySet<EdgeId>,
  blocked: ReadonlySet<VertexId>,
  vertex: VertexId,
  used: ReadonlySet<EdgeId>,
): number {
  if (used.size > 0 && blocked.has(vertex)) return used.size;
  return requireVertex(state.board, vertex)
    .edges.filter((edge) => ownEdges.has(edge) && !used.has(edge))
    .reduce((longest, edge) => {
      const [first, second] = requireEdge(state.board, edge).vertices;
      const next = first === vertex ? second : first;
      return Math.max(
        longest,
        measureFrom(state, ownEdges, blocked, next, new Set([...used, edge])),
      );
    }, used.size);
}

// @FollowsBlueprint core-decision
export function measureLongestRoad(state: PlacementTable, seat: SeatIndex): number {
  const ownEdges = new Set([
    ...state.roads.filter((road) => road.seat === seat).map((road) => road.edge),
    ...listShipEdges(state, seat),
  ]);
  const blocked = new Set([
    ...state.buildings
      .filter((building) => building.seat !== seat)
      .map((building) => building.vertex),
    ...listRivalDefenderVertices(state, seat),
  ]);
  const starts = new Set([...ownEdges].flatMap((edge) => requireEdge(state.board, edge).vertices));
  return [...starts].reduce(
    (longest, vertex) =>
      Math.max(longest, measureFrom(state, ownEdges, blocked, vertex, new Set())),
    0,
  );
}

function selectUniqueLeader(
  scores: readonly { readonly seat: SeatIndex; readonly score: number }[],
  minimum: number,
): SeatIndex | null {
  const best = Math.max(...scores.map((entry) => entry.score));
  const leaders = scores.filter((entry) => entry.score === best);
  const isUnique = best >= minimum && leaders.length === 1;
  return leaders.find(() => isUnique)?.seat ?? null;
}

export function settleLongestRoad(state: GameState): GameState {
  const scores = state.seats.map((current) => ({
    seat: current.seat,
    score: measureLongestRoad(state, current.seat),
  }));
  const holder = state.awards.longestRoad;
  const holderScore = scores.find((entry) => entry.seat === holder)?.score ?? 0;
  const keepsAward =
    holderScore >= LONGEST_ROAD_MINIMUM && scores.every((entry) => entry.score <= holderScore);
  return {
    ...state,
    awards: {
      ...state.awards,
      longestRoad: keepsAward ? holder : selectUniqueLeader(scores, LONGEST_ROAD_MINIMUM),
    },
  };
}

export function settleLargestArmy(state: GameState): GameState {
  const holder = state.awards.largestArmy;
  const holderKnights = holder === null ? 0 : requireSeat(state, holder).playedKnights;
  const challenger = state.seats.find(
    (current) =>
      current.playedKnights >= LARGEST_ARMY_MINIMUM && current.playedKnights > holderKnights,
  );
  return challenger === undefined
    ? state
    : { ...state, awards: { ...state.awards, largestArmy: challenger.seat } };
}
