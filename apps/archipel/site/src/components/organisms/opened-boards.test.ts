import {
  EXPANSIONS,
  type Expansion,
  type GameSettings,
  type SeatCount,
} from '@domain/game-settings.types';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureRise } from '@site/lib/board/board-tilt.utils';
import { measureClash, measureSpill, traceShape } from '@site/lib/board/board-shape.utils';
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
import { openBoard } from './board-opening.core';
import {
  composeOpening,
  isOnTheDrawnBoard,
  listFaults,
  listFrames,
  listOutlinesOver,
  standOnServedCorners,
  traceRate,
} from './board-opening.test-utils';
import { type BoardScene } from './board-scene.core';

const ROUNDING = 1e-9;
const HALF = 0.5;
const READABLE_PIRATE = { rateHiddenPixels: 0.5, pirateHiddenPixels: 5, fromScale: 30 };
const SEAT_COUNTS: readonly SeatCount[] = [2, 3, 4, 5, 6];
const GENERATED_SEEDS = ['a', 'b', 'c'];
const CLASSIC_PIECES: readonly StandingSprite[] = ['settlement', 'city'];
const CITIES_PIECES: readonly StandingSprite[] = [
  'active-defender',
  'idle-defender',
  'walled-city',
];

const EXPANSION_SETS: readonly (readonly Expansion[])[] = [[], ['sea'], ['cities'], EXPANSIONS];
const TABLES = EXPANSION_SETS.flatMap((expansions) =>
  SEAT_COUNTS.map((seatCount) => ({
    expansions,
    seatCount,
    name: `${seatCount} seats, ${expansions.join(' and ') || 'no expansion'}`,
  })),
);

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
    scene: { ...scene, figures: { ...scene.figures, blockers: [pirate] } },
    outline: outlineFigure('pirate', spot),
  };
}

// @FollowsBlueprint test-exhaustive-domain
describe.each(TABLES)('the board a table of $name opens on', ({ expansions, seatCount }) => {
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
  const pieces = expansions.includes('cities')
    ? [...CLASSIC_PIECES, ...CITIES_PIECES]
    : CLASSIC_PIECES;

  it('shows every tile, number and port whole and clear, with no piece', () => {
    for (const map of maps) {
      const scene = composeOpening(map, 'start');
      expect(frames.flatMap((frame) => listFaults(scene, frame))).toEqual([]);
    }
  });

  it.each(pieces)('keeps them so with a %s on one, then the other, served corner', (sprite) => {
    for (const map of maps) {
      const scene = composeOpening(map, 'start');
      const settled = ([0, 1] as const).map((corner) =>
        standOnServedCorners(scene, sprite, corner),
      );
      expect(settled.flatMap((one) => frames.flatMap((frame) => listFaults(one, frame)))).toEqual(
        [],
      );
    }
  });

  it('moors each port clear of the pirate wherever the board is large enough', () => {
    for (const map of expansions.includes('sea') ? maps : []) {
      const scene = composeOpening(map, 'start');
      for (const frame of frames) {
        for (const [index, port] of scene.layout.ports.entries()) {
          const sailed = sailPirateTo(scene, port.tile);
          const opened = openBoard(sailed.scene, frame);
          const stand = opened.ports[index];
          if (stand === undefined) throw new Error('no port');
          const pixels = frame.width / opened.opened.width;
          const isLargeEnough = pixels >= READABLE_PIRATE.fromScale;
          const rate = traceRate(stand, opened.smallestFont);
          const hiddenRate = listOutlinesOver(sailed.scene).map((outline) =>
            measureClash(rate, outline),
          );
          const hiddenPirate = measureClash(traceSign(stand), sailed.outline);
          const most = Math.max(
            Math.max(0, ...hiddenRate) * pixels - READABLE_PIRATE.rateHiddenPixels,
            hiddenPirate * pixels - READABLE_PIRATE.pirateHiddenPixels,
          );
          expect(isLargeEnough && most > 0).toBe(false);
        }
      }
    }
  });

  it('keeps them so among the pieces of a game under way', () => {
    const scene = composeOpening(settings, 'midgame');
    const faults = frames.flatMap((frame) => listFaults(scene, frame));
    expect(faults).toEqual([]);
  });

  it('cuts no piece and no yellow disc under a chosen one, wherever it may stand', () => {
    for (const map of maps) {
      const scene = composeOpening(map, 'start');
      const outlines = listOutlinesOfEveryFigure(scene, pieces);
      for (const frame of frames) {
        const opened = traceFrame(openBoard(scene, frame).opened);
        const spills = outlines.map((outline) => measureSpill(outline, opened));
        expect(Math.max(...spills)).toBeLessThan(ROUNDING);
      }
    }
  });
});
