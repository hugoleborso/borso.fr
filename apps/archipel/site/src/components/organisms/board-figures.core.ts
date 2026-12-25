import type { SeatIndex } from '@domain/game-settings.types';
import type { CitiesPublicState, SeaPublicState, SeatView } from '@domain/views/seat-view.types';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { projectGround } from '@site/lib/board/board-tilt.utils';
import type { PortLayout } from '@site/lib/board/port-placing.core';
import type { BoardLayout, PortAnchor, TileLayout } from '@site/lib/board/board-layout.core';
import { type BoardAddress, keyOfAddress } from '@site/lib/board/board-targets.core';
import {
  type BlockerSprite,
  type FigureSprite,
  readRoadSprite,
  type RoadSprite,
  type StandingSprite,
} from '@site/lib/board/figure-atlas.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import type { PaintName } from '@site/styles/player-colours.utils';
import { locateAddress, requireEdgeLayout, requireTileLayout } from './board-places.core';

const LEVEL_COAST = 1e-9;

export interface PlacedFigure<TSprite extends FigureSprite = FigureSprite> {
  readonly key: string;
  readonly address: BoardAddress;
  readonly sprite: TSprite;
  readonly colour: PaintName | null;
  readonly at: Point;
  readonly isPlanned: boolean;
}

export interface PlacedFigures {
  readonly roads: readonly PlacedFigure<RoadSprite>[];
  readonly standing: readonly PlacedFigure<StandingSprite>[];
  readonly blockers: readonly PlacedFigure<BlockerSprite>[];
}

export interface PiecesView extends Pick<SeatView, 'blocker' | 'buildings' | 'roads'> {
  readonly sea: Pick<SeaPublicState, 'pirate' | 'ships'> | null;
  readonly cities: Pick<CitiesPublicState, 'cityWalls' | 'defenders'> | null;
}

export interface FiguresRequest {
  readonly view: PiecesView;
  readonly layout: BoardLayout;
  readonly colourOf: (seat: SeatIndex) => PaintName;
  readonly own: SeatIndex | null;
  readonly plans: readonly PlannedBuild[];
}

interface FigureStart {
  readonly colour: PaintName;
  readonly isPlanned: boolean;
}

function sortFarToNear<TSprite extends FigureSprite>(
  figures: readonly PlacedFigure<TSprite>[],
): PlacedFigure<TSprite>[] {
  return figures.toSorted((left, right) => left.at.y - right.at.y);
}

function placeFigure<TSprite extends FigureSprite>(
  layout: BoardLayout,
  address: BoardAddress,
  sprite: TSprite,
  start: FigureStart,
): PlacedFigure<TSprite> {
  const key = keyOfAddress(address);
  return {
    ...start,
    key: start.isPlanned ? `plan-${key}` : key,
    address,
    sprite,
    at: locateAddress(layout, address),
  };
}

function layRoad(layout: BoardLayout, edge: number, start: FigureStart): PlacedFigure<RoadSprite> {
  const sprite = readRoadSprite(requireEdgeLayout(layout, edge).degrees);
  return placeFigure(layout, { kind: 'edge', edge }, sprite, start);
}

export function placeBlocker(tile: TileLayout): Point {
  return { x: tile.centre.x, y: tile.centre.y + HEX_RADIUS * MARK.blocker.down };
}

export function placePirate(tile: TileLayout, ports: readonly PortAnchor[]): Point {
  const { centre } = tile;
  const port = ports.find((anchor) => anchor.tile === tile.id);
  if (port === undefined) return centre;
  const { across, above, below } = MARK.pirateBesidePort;
  const isCoastBelow = port.outward.y < -LEVEL_COAST;
  return {
    x: centre.x + HEX_RADIUS * across,
    y: centre.y + projectGround({ x: 0, y: HEX_RADIUS * (isCoastBelow ? below : -above) }).y,
  };
}

function standBlocker(
  sprite: BlockerSprite,
  tile: TileLayout,
  spot: Point,
): PlacedFigure<BlockerSprite> {
  return {
    key: sprite,
    address: { kind: 'tile', tile: tile.id },
    sprite,
    colour: null,
    at: spot,
    isPlanned: false,
  };
}

// @FollowsBlueprint core-view-projection
export function placeFigures(request: FiguresRequest): PlacedFigures {
  const { view, layout, colourOf, own, plans } = request;
  const walls = new Set(view.cities?.cityWalls);
  const built = (seat: SeatIndex): FigureStart => ({ colour: colourOf(seat), isPlanned: false });
  const stand = (vertex: number, sprite: StandingSprite, start: FigureStart) =>
    placeFigure(layout, { kind: 'vertex', vertex }, sprite, start);
  const roads = view.roads.map((road) => layRoad(layout, road.edge, built(road.seat)));
  const pirate = view.sea?.pirate ?? null;
  const robbed = requireTileLayout(layout, view.blocker);
  const blockers = [standBlocker('blocker', robbed, placeBlocker(robbed))];
  if (pirate !== null) {
    const sailed = requireTileLayout(layout, pirate);
    blockers.push(standBlocker('pirate', sailed, placePirate(sailed, layout.ports)));
  }
  const standing = [
    ...view.buildings.map(({ vertex, kind, seat }) =>
      stand(vertex, walls.has(vertex) ? 'walled-city' : kind, built(seat)),
    ),
    ...(view.cities?.defenders ?? []).map(({ vertex, isActive, seat }) =>
      stand(vertex, isActive ? 'active-defender' : 'idle-defender', built(seat)),
    ),
    ...(view.sea?.ships ?? []).map(({ edge, seat }) =>
      placeFigure(layout, { kind: 'edge', edge }, 'ship' as const, built(seat)),
    ),
  ];
  if (own !== null) {
    const start = { colour: colourOf(own), isPlanned: true };
    for (const plan of plans) {
      if (plan.kind === 'road') roads.push(layRoad(layout, plan.edge, start));
      else standing.push(stand(plan.vertex, plan.kind, start));
    }
  }
  return { roads: sortFarToNear(roads), standing, blockers };
}

export function listUpright(figures: PlacedFigures): readonly PlacedFigure[] {
  return sortFarToNear<FigureSprite>([...figures.standing, ...figures.blockers]);
}

export type Upright =
  | { readonly kind: 'figure'; readonly at: Point; readonly figure: PlacedFigure }
  | { readonly kind: 'port'; readonly at: Point; readonly port: PortLayout };

export function listFarToNear(
  figures: readonly PlacedFigure[],
  ports: readonly PortLayout[],
): readonly Upright[] {
  return [
    ...figures.map((figure) => ({ kind: 'figure' as const, at: figure.at, figure })),
    ...ports.map((port) => ({ kind: 'port' as const, at: port.ship, port })),
  ].toSorted((left, right) => left.at.y - right.at.y);
}

export function listAfloat(figures: PlacedFigures): readonly PlacedFigure[] {
  return listUpright(figures).filter(({ sprite }) => sprite === 'ship' || sprite === 'pirate');
}

export function isLiftedFigure(figure: PlacedFigure, chosenKey: string | null): boolean {
  return figure.address.kind === 'edge' && figure.key === chosenKey;
}
