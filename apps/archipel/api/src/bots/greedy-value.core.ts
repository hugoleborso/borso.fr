// SPDX-License-Identifier: MIT
// SPDX-FileCopyrightText: 2026 Jackson Stokes
// SPDX-FileContributor: ported to TypeScript from https://github.com/jvstokes/catan engine/catan.cpp (spot_value, greedy_value), generalized from two seats to six
import type { Board, EdgeId, Resource, Terrain, VertexId } from '@domain/board/board.types';
import { RESOURCES } from '@domain/board/board.types';
import { requireEdge, requireTile, requireVertex } from '@domain/board/board-graph.core';
import { countPips } from '@domain/board/harvest-score.core';
import { isLandTile, readTerrain } from '@domain/board/coast.core';
import type { Building } from '@domain/game-state.types';
import { BUILD_COSTS } from '@domain/rules/build-cost.core';
import { hasCards, readCount } from '@domain/rules/hand.core';
import type { BotPosition } from './bot-position.types';
import type { StyleWeights } from './bot-styles.core';

const POINT_VALUE = 10;
const RESOURCE_PORT_BONUS = 0.15;
const OPPONENT_PRODUCTION_PENALTY = 0.35;
const PORT_SPOT_VALUE = 1.0;
const MOST_COUNTED_REACHABLE_SPOTS = 2;
const NEAR_SPOT_VALUE = 0.4;
const MOST_COUNTED_NEAR_SPOTS = 3;
const BEST_SPOT_SHARE = 0.15;
const BEST_NEAR_SPOT_SHARE = 0.08;
const HELD_CARD_VALUE = 0.25;
const MOST_COUNTED_HELD_CARDS = 4;
const OVER_LIMIT_PENALTY = 0.6;

const PRODUCING_LEVEL: Readonly<Record<Building['kind'], number>> = { settlement: 1, city: 2 };

function readResource(terrain: Terrain | null): Resource | null {
  return RESOURCES.find((resource) => resource === terrain) ?? null;
}

function readGoldWeight(weights: StyleWeights): number {
  return Math.max(...RESOURCES.map((resource) => weights.resources[resource]));
}

function readTileWeight(weights: StyleWeights, terrain: Terrain | null): number {
  const resource = readResource(terrain);
  if (resource !== null) return weights.resources[resource];
  // Stryker disable next-line ConditionalExpression: equivalent mutant, since a desert or sea tile carries no token, so its weight multiplies nothing
  return terrain === 'gold' ? readGoldWeight(weights) : 0;
}

// @FollowsBlueprint core-decision
export function scoreSpot(board: Board, vertex: VertexId, weights: StyleWeights): number {
  const harvest = requireVertex(board, vertex).tiles.reduce((value, tileId) => {
    const face = requireTile(board, tileId).face;
    return value + countPips(face) * readTileWeight(weights, readTerrain(face));
  }, 0);
  const isPort = board.ports.some((port) => port.vertices.includes(vertex));
  return isPort ? harvest + PORT_SPOT_VALUE : harvest;
}

function findBuildingAt(position: BotPosition, vertex: VertexId): Building | undefined {
  return position.buildings.find((building) => building.vertex === vertex);
}

interface Occupancy {
  readonly occupied: ReadonlySet<VertexId>;
  readonly defended: ReadonlySet<VertexId>;
  readonly roadEdges: ReadonlySet<EdgeId>;
  readonly ownRoadVertices: ReadonlySet<VertexId>;
}

function readOccupancy(position: BotPosition): Occupancy {
  return {
    occupied: new Set(position.buildings.map((building) => building.vertex)),
    defended: new Set(position.defended),
    roadEdges: new Set(position.roads.map((road) => road.edge)),
    ownRoadVertices: new Set(
      position.roads
        .filter((road) => road.seat === position.seat)
        .flatMap((road) => requireEdge(position.board, road.edge).vertices),
    ),
  };
}

function isFreeIn(board: Board, occupancy: Occupancy, vertex: VertexId): boolean {
  const spot = requireVertex(board, vertex);
  return (
    !occupancy.occupied.has(vertex) &&
    !occupancy.defended.has(vertex) &&
    spot.neighbours.every((neighbour) => !occupancy.occupied.has(neighbour)) &&
    spot.tiles.some((tile) => isLandTile(requireTile(board, tile)))
  );
}

export function isFreeSpot(position: BotPosition, vertex: VertexId): boolean {
  return isFreeIn(position.board, readOccupancy(position), vertex);
}

function readOtherEnd(board: Board, edge: EdgeId, vertex: VertexId): VertexId {
  const [first, second] = requireEdge(board, edge).vertices;
  return first === vertex ? second : first;
}

function isOneRoadAway(board: Board, occupancy: Occupancy, vertex: VertexId): boolean {
  return requireVertex(board, vertex).edges.some(
    (edge) =>
      !occupancy.roadEdges.has(edge) &&
      occupancy.ownRoadVertices.has(readOtherEnd(board, edge, vertex)),
  );
}

interface Reach {
  readonly reachable: number;
  readonly near: number;
  readonly best: number;
  readonly bestNear: number;
}

function measureReach(position: BotPosition, weights: StyleWeights): Reach {
  const { board } = position;
  const occupancy = readOccupancy(position);
  return board.vertices
    .filter((vertex) => isFreeIn(board, occupancy, vertex.id))
    .reduce<Reach>(
      (reach, vertex) => {
        const value = scoreSpot(board, vertex.id, weights);
        if (occupancy.ownRoadVertices.has(vertex.id)) {
          return { ...reach, reachable: reach.reachable + 1, best: Math.max(reach.best, value) };
        }
        if (!isOneRoadAway(board, occupancy, vertex.id)) return reach;
        return { ...reach, near: reach.near + 1, bestNear: Math.max(reach.bestNear, value) };
      },
      { reachable: 0, near: 0, best: 0, bestNear: 0 },
    );
}

function measureTrailFrom(
  position: BotPosition,
  ownEdges: ReadonlySet<EdgeId>,
  vertex: VertexId,
  used: ReadonlySet<EdgeId>,
): number {
  const owner = findBuildingAt(position, vertex)?.seat ?? position.seat;
  if (owner !== position.seat) return used.size;
  return requireVertex(position.board, vertex)
    .edges.filter((edge) => ownEdges.has(edge) && !used.has(edge))
    .reduce(
      (longest, edge) =>
        Math.max(
          longest,
          measureTrailFrom(
            position,
            ownEdges,
            readOtherEnd(position.board, edge, vertex),
            new Set([...used, edge]),
          ),
        ),
      used.size,
    );
}

export function measureRoadLength(position: BotPosition): number {
  const ownEdges = new Set(
    position.roads.filter((road) => road.seat === position.seat).map((road) => road.edge),
  );
  const starts = new Set(
    [...ownEdges].flatMap((edge) => requireEdge(position.board, edge).vertices),
  );
  return [...starts].reduce(
    (longest, vertex) => Math.max(longest, measureTrailFrom(position, ownEdges, vertex, new Set())),
    0,
  );
}

interface Production {
  readonly own: Readonly<Partial<Record<Resource | 'gold', number>>>;
  readonly opponents: number;
}

function measureProduction(position: BotPosition, weights: StyleWeights): Production {
  return position.buildings.reduce<Production>(
    (production, building) => {
      const level = PRODUCING_LEVEL[building.kind];
      return requireVertex(position.board, building.vertex).tiles.reduce((sum, tileId) => {
        const face = requireTile(position.board, tileId).face;
        const terrain = readTerrain(face);
        const key = terrain === 'gold' ? 'gold' : readResource(terrain);
        if (tileId === position.blocker) return sum;
        // Stryker disable next-line ConditionalExpression: equivalent mutant, since a tile with no resource carries no token and yields nothing
        if (key === null) return sum;
        const yieldValue = countPips(face) * level;
        if (building.seat !== position.seat) {
          return {
            ...sum,
            opponents: sum.opponents + yieldValue * readTileWeight(weights, terrain),
          };
        }
        return { ...sum, own: { ...sum.own, [key]: readCount(sum.own, key) + yieldValue } };
      }, production);
    },
    { own: {}, opponents: 0 },
  );
}

function listResourcePorts(position: BotPosition): Resource[] {
  const ownVertices = new Set(
    position.buildings
      .filter((building) => building.seat === position.seat)
      .map((building) => building.vertex),
  );
  const heldPorts = position.board.ports.filter((port) =>
    port.vertices.some((vertex) => ownVertices.has(vertex)),
  );
  // Stryker disable next-line ConditionalExpression,ArrayDeclaration: equivalent mutant, since a generic port names no resource and the bonus looks up resources only
  return heldPorts.flatMap((port) => (port.trade.kind === 'resource' ? [port.trade.resource] : []));
}

function scoreProduction(position: BotPosition, weights: StyleWeights): number {
  const production = measureProduction(position, weights);
  const resourcePorts = listResourcePorts(position);
  const resourceValue = RESOURCES.reduce((value, resource) => {
    const produced = readCount(production.own, resource);
    const portBonus = resourcePorts.includes(resource) ? RESOURCE_PORT_BONUS * produced : 0;
    return (
      value +
      weights.production * produced * weights.resources[resource] +
      (produced > 0 ? weights.distinctResources : 0) +
      portBonus
    );
  }, 0);
  const goldValue =
    weights.production * readCount(production.own, 'gold') * readGoldWeight(weights);
  const opponentShare = production.opponents / Math.max(1, position.opponentCount);
  return resourceValue + goldValue - OPPONENT_PRODUCTION_PENALTY * opponentShare;
}

function scoreReach(position: BotPosition, reach: Reach, weights: StyleWeights): number {
  if (position.supply.settlements === 0) return 0;
  return (
    weights.reachableSpots * Math.min(reach.reachable, MOST_COUNTED_REACHABLE_SPOTS) +
    NEAR_SPOT_VALUE * Math.min(reach.near, MOST_COUNTED_NEAR_SPOTS) +
    BEST_SPOT_SHARE * reach.best +
    BEST_NEAR_SPOT_SHARE * reach.bestNear
  );
}

function scoreCards(position: BotPosition, weights: StyleWeights): number {
  const knights = readCount(position.developmentCards, 'knight');
  const progress =
    readCount(position.developmentCards, 'road-building') +
    readCount(position.developmentCards, 'year-of-plenty') +
    readCount(position.developmentCards, 'monopoly');
  return (
    weights.knightsPlayed * position.playedKnights +
    weights.knightsHeld * knights +
    weights.progressCardsHeld * progress
  );
}

function scoreHand(position: BotPosition): number {
  const held = RESOURCES.reduce(
    (value, resource) =>
      value +
      HELD_CARD_VALUE * Math.min(readCount(position.hand, resource), MOST_COUNTED_HELD_CARDS),
    0,
  );
  const total = Object.values(position.hand).reduce((sum, count) => sum + count, 0);
  return held - OVER_LIMIT_PENALTY * Math.max(0, total - position.handLimit);
}

function scoreReadiness(position: BotPosition, reach: Reach, weights: StyleWeights): number {
  const ownSettlements = position.buildings.filter(
    (building) => building.seat === position.seat && building.kind === 'settlement',
  ).length;
  const isCityReady =
    position.supply.cities > 0 && ownSettlements > 0 && hasCards(position.hand, BUILD_COSTS.city);
  const isSettlementReady =
    position.supply.settlements > 0 &&
    reach.reachable > 0 &&
    hasCards(position.hand, BUILD_COSTS.settlement);
  const isDevelopmentReady =
    position.developmentDeck > 0 && hasCards(position.hand, BUILD_COSTS['development-card']);
  return (
    (isCityReady ? weights.cityReady : 0) +
    (isSettlementReady ? weights.settlementReady : 0) +
    (isDevelopmentReady ? weights.developmentReady : 0)
  );
}

export function scoreGreedyValue(position: BotPosition, weights: StyleWeights): number {
  const reach = measureReach(position, weights);
  return (
    POINT_VALUE * position.victoryPoints +
    scoreProduction(position, weights) +
    scoreReach(position, reach, weights) +
    weights.roadLength * measureRoadLength(position) +
    scoreCards(position, weights) +
    scoreHand(position) +
    scoreReadiness(position, reach, weights) +
    position.bonus
  );
}
