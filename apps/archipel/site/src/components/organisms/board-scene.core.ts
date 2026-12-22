import type { Action, ActionType } from '@domain/action.types';
import type { PlayerColour } from '@domain/game-settings.types';
import type { CitiesPublicState, SeatView } from '@domain/views/seat-view.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { readGlyphConcept } from '@site/lib/board/board-drawing.utils';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { type BoardLayout, layOutBoard, type TileLayout } from '@site/lib/board/board-layout.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import {
  type BoardAddress,
  type BoardTarget,
  keyOfAddress,
  listBoardTargets,
  selectChosenSpot,
} from '@site/lib/board/board-targets.core';
import { selectOwnSeat } from '@site/lib/game-screen.core';
import type { PlannedBuild } from '@site/lib/planned-builds.core';
import {
  paintPlayerColour,
  readPaintName,
  type SeatPaint,
  selectSeatColour,
} from '@site/styles/player-colours.utils';
import { type BoardMarks, placeMarks } from './board-marks.core';
import { type PiecesView, type PlacedFigures, placeFigures } from './board-figures.core';
import { locateAddress, requireTileLayout } from './board-places.core';

export interface PlacedMerchant {
  readonly at: Point;
  readonly paint: SeatPaint;
}

export interface PlacedTarget {
  readonly target: BoardTarget;
  readonly at: Point;
}

export interface PaintedTileLayout {
  readonly tile: TileLayout;
  readonly glyph: IconConcept;
}

export interface BoardScene {
  readonly layout: BoardLayout;
  readonly drawsSea: boolean;
  readonly paintedTiles: readonly PaintedTileLayout[];
  readonly hiddenTiles: readonly TileLayout[];
  readonly seaTiles: readonly TileLayout[];
  readonly figures: PlacedFigures;
  readonly marks: BoardMarks;
  readonly merchant: PlacedMerchant | null;
  readonly tappable: readonly PlacedTarget[];
}

export interface DrawnView
  extends PiecesView, Pick<SeatView, 'viewer' | 'settings' | 'board' | 'legalActions'> {
  readonly cities: Pick<CitiesPublicState, 'cityWalls' | 'defenders' | 'merchant'> | null;
}

export interface SceneRequest {
  readonly view: DrawnView;
  readonly seatColours: readonly PlayerColour[];
  readonly shownTypes: ReadonlySet<ActionType> | null;
  readonly movingFrom: BoardAddress | null;
  readonly choice?: BoardTarget | null;
  readonly plans?: readonly PlannedBuild[];
  readonly awaited?: Action | null;
}

function listPaintedTiles(tiles: readonly TileLayout[]): PaintedTileLayout[] {
  return tiles.flatMap((tile) => {
    const glyph = readGlyphConcept(tile.look);
    return glyph === null ? [] : [{ tile, glyph }];
  });
}

export function readDrawnView(
  { viewer, settings, board, buildings, roads, blocker, sea, cities, legalActions }: SeatView,
  shownTypes: ReadonlySet<ActionType> | null,
): DrawnView {
  return {
    viewer,
    settings,
    board,
    buildings,
    roads,
    blocker,
    sea: sea === null ? null : { pirate: sea.pirate, ships: sea.ships },
    cities:
      cities === null
        ? null
        : {
            cityWalls: cities.cityWalls,
            defenders: cities.defenders,
            merchant: cities.merchant,
          },
    legalActions: legalActions.filter((action) => shownTypes?.has(action.type) ?? true),
  };
}

export function layOutView({
  settings,
  board,
}: Pick<DrawnView, 'settings' | 'board'>): BoardLayout {
  return layOutBoard(board, settings.expansions.includes('sea'));
}

export function placeMerchant(tile: TileLayout): Point {
  return { x: tile.centre.x - HEX_RADIUS * MARK.merchant.shift, y: tile.centre.y };
}

export function findTargetByKey(
  tappable: readonly PlacedTarget[],
  key: string,
): BoardTarget | null {
  return tappable.find(({ target }) => keyOfAddress(target.address) === key)?.target ?? null;
}

// @FollowsBlueprint core-view-projection
export function composeBoardScene(
  request: SceneRequest,
  layout: BoardLayout = layOutView(request.view),
): BoardScene {
  const { view, seatColours, movingFrom, choice = null, plans = [], awaited = null } = request;
  const drawsSea = view.settings.expansions.includes('sea');
  const targets = listBoardTargets(view.legalActions, request.shownTypes, movingFrom);
  const figures = placeFigures({
    view,
    layout,
    colourOf: (seat) => readPaintName(selectSeatColour(seatColours, seat)),
    own: selectOwnSeat(view),
    plans,
  });
  const merchant = view.cities?.merchant ?? null;
  return {
    layout,
    drawsSea,
    paintedTiles: listPaintedTiles(layout.tiles),
    hiddenTiles: layout.tiles.filter((tile) => tile.look === 'hidden'),
    seaTiles: drawsSea ? layout.tiles.filter((tile) => !tile.isLand) : [],
    figures,
    marks: placeMarks({
      layout,
      figures,
      targets,
      chosen: selectChosenSpot(movingFrom, choice, awaited),
      awaited,
    }),
    merchant:
      merchant === null
        ? null
        : {
            at: placeMerchant(requireTileLayout(layout, merchant.tile)),
            paint: paintPlayerColour(selectSeatColour(seatColours, merchant.seat)),
          },
    tappable: targets.map((target) => ({ target, at: locateAddress(layout, target.address) })),
  };
}
