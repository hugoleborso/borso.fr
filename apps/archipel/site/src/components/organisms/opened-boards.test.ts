import {
  EXPANSIONS,
  type Expansion,
  type GameSettings,
  type SeatCount,
} from '@domain/game-settings.types';
import { HEX_RADIUS, type Point } from '@site/lib/board/board-geometry.core';
import { MARK } from '@site/lib/board/board-proportions.utils';
import { measureSpill, traceShape } from '@site/lib/board/board-shape.utils';
import {
  measureDisc,
  outlineFigure,
  readRoadSprite,
  type StandingSprite,
} from '@site/lib/board/figure-atlas.core';
import { traceFrame } from '@site/lib/board/port-placing.core';
import { describe, expect, it } from 'vitest';
import { makeFixtureSettings } from './board-fixtures.core';
import { placeBlocker } from './board-figures.core';
import { openBoard } from './board-opening.core';
import {
  composeOpening,
  isOnTheDrawnBoard,
  listFaults,
  listFrames,
  RINGED_TILE_PIXELS,
  standOnServedCorners,
} from './board-opening.test-utils';
import { type BoardScene } from './board-scene.core';

const ROUNDING = 1e-9;
const HALF = 0.5;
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
  const { drop, rim, thickness } = MARK.disc;
  const { across, down } = measureDisc(sprite, true);
  const line = HEX_RADIUS * rim * HALF;
  return traceShape([
    { x: corner.x - across - line, y: corner.y + HEX_RADIUS * drop - down },
    { x: corner.x + across + line, y: corner.y + HEX_RADIUS * (drop + thickness) + down },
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
      ...(scene.drawsSea ? [outlineFigure('pirate', placeBlocker(tile))] : []),
    ]),
  ];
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

  it('keeps them so among the pieces of a game under way', () => {
    const scene = composeOpening(settings, 'midgame');
    const faults = frames.flatMap((frame) => listFaults(scene, frame, RINGED_TILE_PIXELS));
    expect(faults).toEqual([]);
  });

  it('cuts no piece and no brass disc under a chosen one, wherever it may stand', () => {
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
