import type { ActionType } from '@domain/action.types';
import type { BuildingKind } from '@domain/game-state.types';
import type { PlayerColour, SeatIndex } from '@domain/game-settings.types';
import type { HarvestHint, SeatView } from '@domain/views/seat-view.types';
import {
  paintPlayerColour,
  type SeatPaint,
  selectSeatColour,
} from '@site/styles/player-colours.utils';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { readGlyphConcept } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import {
  type BoardLayout,
  type EdgeLayout,
  layOutBoard,
  type TileLayout,
} from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { selectOwnSeat } from '@site/lib/game-screen.core';
import type { RefusedSpot } from '@site/lib/refused-spot.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import {
  type BoardAddress,
  type BoardTarget,
  keyOfAddress,
  listBoardTargets,
} from '@site/lib/board/board-targets.core';

export function locateSpot(layout: BoardLayout, spot: RefusedSpot | null): Point | null {
  if (spot === null) return null;
  if (spot.kind === 'vertex') return layout.vertices.get(spot.vertex) ?? null;
  return layout.edges.get(spot.edge)?.middle ?? null;
}

export interface PlacedOnEdge {
  readonly key: string;
  readonly edge: EdgeLayout;
  readonly paint: SeatPaint;
}

export interface PlacedBuilding {
  readonly key: string;
  readonly kind: BuildingKind;
  readonly at: Point;
  readonly paint: SeatPaint;
  readonly hasWall: boolean;
}

export interface PlacedDefender {
  readonly key: string;
  readonly at: Point;
  readonly paint: SeatPaint;
  readonly isActive: boolean;
}

export interface PlacedBlocker {
  readonly at: Point;
  readonly size: number;
}

export interface PlacedMerchant {
  readonly at: Point;
  readonly paint: SeatPaint;
}

export interface PlacedTarget {
  readonly key: string;
  readonly target: BoardTarget;
  readonly at: Point;
}

export interface PlacedEdgeTarget extends PlacedTarget {
  readonly edge: EdgeLayout;
}

export interface PlacedHint extends PlacedTarget {
  readonly hint: HarvestHint;
}

export interface PaintedTileLayout {
  readonly tile: TileLayout;
  readonly glyph: IconConcept;
}

export interface SortedTargets {
  readonly vertexTargets: readonly PlacedTarget[];
  readonly edgeTargets: readonly PlacedEdgeTarget[];
  readonly tileTargets: readonly PlacedTarget[];
  readonly hints: readonly PlacedHint[];
}

export interface BoardScene {
  readonly layout: BoardLayout;
  readonly drawsSea: boolean;
  readonly paintedTiles: readonly PaintedTileLayout[];
  readonly hiddenTiles: readonly TileLayout[];
  readonly seaTiles: readonly TileLayout[];
  readonly roads: readonly PlacedOnEdge[];
  readonly ships: readonly PlacedOnEdge[];
  readonly buildings: readonly PlacedBuilding[];
  readonly defenders: readonly PlacedDefender[];
  readonly blocker: PlacedBlocker | null;
  readonly pirate: Point | null;
  readonly merchant: PlacedMerchant | null;
  readonly targets: SortedTargets;
  readonly tappable: readonly PlacedTarget[];
  readonly movingFrom: Point | null;
  readonly plannedRoads: readonly PlacedOnEdge[];
  readonly plannedBuildings: readonly PlacedBuilding[];
}

export interface SceneRequest {
  readonly view: SeatView;
  readonly seatColours: readonly PlayerColour[];
  readonly shownTypes: ReadonlySet<ActionType> | null;
  readonly movingFrom: BoardAddress | null;
  readonly plans?: readonly PlannedBuild[];
}

const BLOCKER_ON_TOKEN_LIFT_IN_RADII = 0.63;
const BLOCKER_ON_TOKEN_SIZE_IN_RADII = 0.24;
const BLOCKER_ALONE_SIZE_IN_RADII = 0.32;
const BLOCKER_ON_TOKEN_LIFT = BLOCKER_ON_TOKEN_LIFT_IN_RADII * HEX_RADIUS;
const BLOCKER_ON_TOKEN_SIZE = BLOCKER_ON_TOKEN_SIZE_IN_RADII * HEX_RADIUS;
const BLOCKER_ALONE_SIZE = BLOCKER_ALONE_SIZE_IN_RADII * HEX_RADIUS;

function requireLaidOut<TValue>(entries: ReadonlyMap<number, TValue>, id: number): TValue {
  const value = entries.get(id);
  if (value === undefined) throw new RangeError(`Nothing laid out at ${id}`);
  return value;
}

function requireTileLayout(layout: BoardLayout, tile: number): TileLayout {
  const laid = layout.tiles[tile];
  if (laid === undefined) throw new RangeError(`No tile ${tile} on this board`);
  return laid;
}

// @FollowsBlueprint core-view-projection
export function locateAddress(layout: BoardLayout, address: BoardAddress): Point {
  switch (address.kind) {
    case 'vertex':
      return requireLaidOut(layout.vertices, address.vertex);
    case 'edge':
      return requireLaidOut(layout.edges, address.edge).middle;
    case 'tile':
      return requireTileLayout(layout, address.tile).centre;
  }
}

export function sortTargets(
  layout: BoardLayout,
  targets: readonly BoardTarget[],
  hints: ReadonlyMap<number, HarvestHint>,
): SortedTargets {
  const vertexTargets: PlacedTarget[] = [];
  const edgeTargets: PlacedEdgeTarget[] = [];
  const tileTargets: PlacedTarget[] = [];
  const placedHints: PlacedHint[] = [];
  for (const target of targets) {
    const placed = {
      key: keyOfAddress(target.address),
      target,
      at: locateAddress(layout, target.address),
    };
    const { address } = target;
    switch (address.kind) {
      case 'vertex': {
        const hint = hints.get(address.vertex);
        if (hint === undefined) vertexTargets.push(placed);
        else placedHints.push({ ...placed, hint });
        break;
      }
      case 'edge':
        edgeTargets.push({ ...placed, edge: requireLaidOut(layout.edges, address.edge) });
        break;
      case 'tile':
        tileTargets.push(placed);
        break;
    }
  }
  return { vertexTargets, edgeTargets, tileTargets, hints: placedHints };
}

function listPaintedTiles(tiles: readonly TileLayout[]): PaintedTileLayout[] {
  return tiles.flatMap((tile) => {
    const glyph = readGlyphConcept(tile.look);
    return glyph === null ? [] : [{ tile, glyph }];
  });
}

export function placeBlocker(tile: TileLayout): PlacedBlocker {
  const hasToken = tile.numberToken !== null;
  return hasToken
    ? {
        at: { x: tile.centre.x, y: tile.centre.y - BLOCKER_ON_TOKEN_LIFT },
        size: BLOCKER_ON_TOKEN_SIZE,
      }
    : { at: tile.centre, size: BLOCKER_ALONE_SIZE };
}

export function placeMerchant(tile: TileLayout): Point {
  return { x: tile.centre.x - HEX_RADIUS * MARK.merchant.shift, y: tile.centre.y };
}

interface PlacedPlans {
  readonly plannedRoads: readonly PlacedOnEdge[];
  readonly plannedBuildings: readonly PlacedBuilding[];
}

const NO_PLANS: PlacedPlans = { plannedRoads: [], plannedBuildings: [] };

function placePlans(
  layout: BoardLayout,
  plans: readonly PlannedBuild[],
  paint: SeatPaint,
): PlacedPlans {
  return {
    plannedRoads: plans.flatMap((plan) =>
      plan.kind === 'road'
        ? [{ key: `plan-${plan.edge}`, edge: requireLaidOut(layout.edges, plan.edge), paint }]
        : [],
    ),
    plannedBuildings: plans.flatMap((plan) =>
      plan.kind === 'road'
        ? []
        : [
            {
              key: `plan-${plan.kind}-${plan.vertex}`,
              kind: plan.kind,
              at: requireLaidOut(layout.vertices, plan.vertex),
              paint,
              hasWall: false,
            },
          ],
    ),
  };
}

export function composeBoardScene(request: SceneRequest): BoardScene {
  const { view, seatColours } = request;
  const paintOf = (seat: SeatIndex): SeatPaint =>
    paintPlayerColour(selectSeatColour(seatColours, seat));
  const drawsSea = view.settings.expansions.includes('sea');
  const walls = new Set<number>(view.cities?.cityWalls);
  const layout = layOutBoard(view.board, {
    drawsSea,
    busyVertices: view.buildings.map((building) => building.vertex),
  });
  const hints = new Map(view.harvestHints.map((hint) => [hint.vertex, hint]));
  const targets = sortTargets(
    layout,
    listBoardTargets(view.legalActions, request.shownTypes, request.movingFrom),
    hints,
  );
  const pirateTile = view.sea?.pirate ?? null;
  const merchant = view.cities?.merchant ?? null;
  const placeOnEdge = (occupant: {
    readonly edge: number;
    readonly seat: SeatIndex;
  }): PlacedOnEdge => ({
    key: `${occupant.edge}`,
    edge: requireLaidOut(layout.edges, occupant.edge),
    paint: paintOf(occupant.seat),
  });
  const own = selectOwnSeat(view);
  const planned = own === null ? NO_PLANS : placePlans(layout, request.plans ?? [], paintOf(own));
  return {
    layout,
    drawsSea,
    paintedTiles: listPaintedTiles(layout.tiles),
    hiddenTiles: layout.tiles.filter((tile) => tile.look === 'hidden'),
    seaTiles: drawsSea ? layout.tiles.filter((tile) => !tile.isLand) : [],
    roads: view.roads.map(placeOnEdge),
    ships: (view.sea?.ships ?? []).map(placeOnEdge),
    buildings: view.buildings.map((building) => ({
      key: `${building.vertex}`,
      kind: building.kind,
      at: requireLaidOut(layout.vertices, building.vertex),
      paint: paintOf(building.seat),
      hasWall: walls.has(building.vertex),
    })),
    defenders: (view.cities?.defenders ?? []).map((defender) => ({
      key: `${defender.vertex}`,
      at: requireLaidOut(layout.vertices, defender.vertex),
      paint: paintOf(defender.seat),
      isActive: defender.isActive,
    })),
    blocker: placeBlocker(requireTileLayout(layout, view.blocker)),
    pirate: pirateTile === null ? null : requireTileLayout(layout, pirateTile).centre,
    merchant:
      merchant === null
        ? null
        : {
            at: placeMerchant(requireTileLayout(layout, merchant.tile)),
            paint: paintOf(merchant.seat),
          },
    targets,
    tappable: [
      ...targets.vertexTargets,
      ...targets.edgeTargets,
      ...targets.tileTargets,
      ...targets.hints,
    ],
    movingFrom: request.movingFrom === null ? null : locateAddress(layout, request.movingFrom),
    ...planned,
  };
}
