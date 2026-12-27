import { type Expansion, type GameSettings, type SeatCount } from '@domain/game-settings.types';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise } from '@site/lib/board/board-tilt.utils';
import {
  measureClash,
  measureSpill,
  type Shape,
  traceShape,
} from '@site/lib/board/board-shape.utils';
import {
  measureDisc,
  outlineFigure,
  readRoadSprite,
  type StandingSprite,
} from '@site/lib/board/figure-atlas.core';
import { traceSign } from '@site/lib/board/board-port.utils';
import { traceFrame } from '@site/lib/board/port-placing.core';
import { describe, expect, it } from 'vitest';
import { makeFixtureSettings } from './board-fixtures.core';
import { placeBlocker, placePirate } from './board-figures.core';
import { requireTileLayout } from './board-places.core';
import {
  composeOpening,
  frameBoardOnce,
  isOnTheDrawnBoard,
  listFaults,
  listFaultsOnce,
  listFrames,
  listOutlinesOver,
  reopenWith,
  standOnServedCorners,
  traceRate,
} from './board-opening.test-utils';
import { type BoardScene } from './board-scene.core';
import type { Viewport } from './board-viewport.core';

const ROUNDING = 1e-9;
const HALF = 0.5;
const READABLE_PIRATE = { rateHiddenPixels: 0.5, pirateHiddenPixels: 5, fromScale: 30 };
const EVERY_TABLE: readonly SeatCount[] = [2, 3, 4, 5, 6];
const LARGE_TABLE = 5;
export const SMALL_TABLES = EVERY_TABLE.filter((seatCount) => seatCount < LARGE_TABLE);
export const LARGE_TABLES = EVERY_TABLE.filter((seatCount) => seatCount >= LARGE_TABLE);
const GENERATED_SEEDS = ['a', 'b', 'c'];
const CLASSIC_PIECES: readonly StandingSprite[] = ['settlement', 'city'];
const CITIES_PIECES: readonly StandingSprite[] = [
  'active-defender',
  'idle-defender',
  'walled-city',
];

function traceChosenDisc(sprite: StandingSprite, corner: Point) {
  const { rim, thickness } = MARK.disc;
  const { across, down } = measureDisc(sprite, true);
  const line = HEX_RADIUS * rim * HALF;
  return traceShape([
    { x: corner.x - across - line, y: corner.y - down },
    { x: corner.x + across + line, y: corner.y + down + measureRise(HEX_RADIUS * thickness) },
  ]);
}

function listOutlinesOfEveryFigure(scene: BoardScene, pieces: readonly StandingSprite[]) {
  const corners = [...scene.layout.vertices.values()].filter((corner) =>
    isOnTheDrawnBoard(scene, corner),
  );
  const edges = [...scene.layout.edges.values()].filter(
    ({ start, end }) => isOnTheDrawnBoard(scene, start) && isOnTheDrawnBoard(scene, end),
  );
  const tiles = scene.layout.tiles.filter((tile) => scene.drawsSea || tile.isLand);
  return [
    ...pieces.flatMap((sprite) => corners.map((corner) => outlineFigure(sprite, corner))),
    ...pieces.flatMap((sprite) => corners.map((corner) => traceChosenDisc(sprite, corner))),
    ...edges.map((edge) => outlineFigure(readRoadSprite(edge.degrees), edge.middle)),
    ...(scene.drawsSea ? edges.map((edge) => outlineFigure('ship', edge.middle)) : []),
    ...tiles.flatMap((tile) => [
      outlineFigure('blocker', placeBlocker(tile)),
      ...(scene.drawsSea ? [outlineFigure('pirate', placePirate(tile, scene.layout.ports))] : []),
    ]),
  ];
}

function sailPirateTo(scene: BoardScene, tile: number) {
  const spot = placePirate(requireTileLayout(scene.layout, tile), scene.layout.ports);
  const pirate = {
    key: 'pirate',
    address: { kind: 'tile', tile },
    sprite: 'pirate',
    colour: null,
    at: spot,
    isPlanned: false,
  } as const;
  return {
    figures: { ...scene.figures, blockers: [pirate] },
    outline: outlineFigure('pirate', spot),
  };
}

function listPortsUnderThePirate(scene: BoardScene, frame: Viewport): string[] {
  const { fromScale, rateHiddenPixels, pirateHiddenPixels } = READABLE_PIRATE;
  const empty = frameBoardOnce(scene, frame);
  const pixels = frame.width / empty.board.opened.width;
  if (pixels < fromScale) return [];
  return scene.layout.ports.flatMap((port, index) => {
    const { figures, outline } = sailPirateTo(scene, port.tile);
    const sailed = reopenWith(empty, figures);
    const stand = sailed.board.ports[index];
    if (stand === undefined) throw new Error('no port');
    const rate = traceRate(stand, sailed.board.smallestFont);
    const hiddenRate = listOutlinesOver(sailed.scene).map((piece) => measureClash(rate, piece));
    const hiddenPirate = measureClash(traceSign(stand), outline);
    const most = Math.max(
      Math.max(0, ...hiddenRate) * pixels - rateHiddenPixels,
      hiddenPirate * pixels - pirateHiddenPixels,
    );
    return most <= 0 ? [] : [`${frame.width} x ${frame.height}: port ${index}, ${most} px over`];
  });
}

function listCutOutlines(scene: BoardScene, outlines: readonly Shape[], frame: Viewport): string[] {
  const opened = traceFrame(frameBoardOnce(scene, frame).board.opened);
  const most = Math.max(...outlines.map((outline) => measureSpill(outline, opened)));
  return most < ROUNDING ? [] : [`${frame.width} x ${frame.height}: a figure is cut by ${most}`];
}

export function describeOpenedBoards(
  expansions: readonly Expansion[],
  seatCounts: readonly SeatCount[] = EVERY_TABLE,
): void {
  describe.each(
    seatCounts.map((seatCount) => ({
      seatCount,
      name: `${seatCount} seats, ${expansions.join(' and ') || 'no expansion'}`,
    })),
  )('the board a table of $name opens on', ({ seatCount }) => {
    const settings: GameSettings = {
      ...makeFixtureSettings('base'),
      expansions: [...expansions],
      seatCount,
      mapLayout: 'standard',
    };
    const maps: GameSettings[] = [
      settings,
      ...GENERATED_SEEDS.map((mapSeed) => ({
        ...settings,
        mapLayout: 'generated' as const,
        mapSeed,
      })),
    ];
    const frames = listFrames(settings);
    const scenes = new Map<GameSettings, BoardScene>();
    const composeStart = (map: GameSettings): BoardScene => {
      const scene = scenes.get(map) ?? composeOpening(map, 'start');
      scenes.set(map, scene);
      return scene;
    };
    const pieces = expansions.includes('cities')
      ? [...CLASSIC_PIECES, ...CITIES_PIECES]
      : CLASSIC_PIECES;

    it('shows every tile, number and port whole and clear, with no piece', () => {
      for (const map of maps) {
        const scene = composeStart(map);
        const faults = listFaultsOnce(scene, frames, 'no piece', (frame) =>
          listFaults(frameBoardOnce(scene, frame)),
        );
        expect(faults).toEqual([]);
      }
    });

    it.each(pieces)('keeps them so with a %s on one, then the other, served corner', (sprite) => {
      for (const map of maps) {
        const scene = composeStart(map);
        for (const corner of [0, 1] as const) {
          const figures = standOnServedCorners(scene, sprite, corner);
          const faults = listFaultsOnce(scene, frames, `${sprite} on corner ${corner}`, (frame) =>
            listFaults(reopenWith(frameBoardOnce(scene, frame), figures)),
          );
          expect(faults).toEqual([]);
        }
      }
    });

    it('moors each port clear of the pirate wherever the board is large enough', () => {
      for (const map of expansions.includes('sea') ? maps : []) {
        const scene = composeStart(map);
        const faults = listFaultsOnce(scene, frames, 'pirate', (frame) =>
          listPortsUnderThePirate(scene, frame),
        );
        expect(faults).toEqual([]);
      }
    });

    it('keeps them so among the pieces of a game under way', () => {
      const scene = composeOpening(settings, 'midgame');
      const faults = frames.flatMap((frame) => listFaults(frameBoardOnce(scene, frame)));
      expect(faults).toEqual([]);
    });

    it('cuts no piece and no yellow disc under a chosen one, wherever it may stand', () => {
      for (const map of maps) {
        const scene = composeStart(map);
        const outlines = listOutlinesOfEveryFigure(scene, pieces);
        const faults = listFaultsOnce(scene, frames, `${pieces.join()} cut`, (frame) =>
          listCutOutlines(scene, outlines, frame),
        );
        expect(faults).toEqual([]);
      }
    });
  });
}
