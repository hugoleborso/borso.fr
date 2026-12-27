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
import { beforeAll, describe, expect, it } from 'vitest';
import { makeFixtureSettings } from './board-fixtures.core';
import { placeBlocker, placePirate } from './board-figures.core';
import { requireTileLayout } from './board-places.core';
import {
  composeOpening,
  frameBoard,
  type FramedBoard,
  isOnTheDrawnBoard,
  listFaults,
  listFrames,
  listOutlinesOver,
  reopenWith,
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

function measureHiddenByPirate(
  sailed: FramedBoard,
  { index, outline }: { readonly index: number; readonly outline: Shape },
): number {
  const { board, scene, viewport } = sailed;
  const stand = board.ports[index];
  if (stand === undefined) throw new Error('no port');
  const pixels = viewport.width / board.opened.width;
  if (pixels < READABLE_PIRATE.fromScale) return 0;
  const rate = traceRate(stand, board.smallestFont);
  const hiddenRate = listOutlinesOver(scene).map((piece) => measureClash(rate, piece));
  const hiddenPirate = measureClash(traceSign(stand), outline);
  return Math.max(
    0,
    Math.max(0, ...hiddenRate) * pixels - READABLE_PIRATE.rateHiddenPixels,
    hiddenPirate * pixels - READABLE_PIRATE.pirateHiddenPixels,
  );
}

// @FollowsBlueprint test-exhaustive-domain
export function describeOpenedBoards(expansions: readonly Expansion[]): void {
  const named = expansions.join(' and ') || 'no expansion';
  const tables = SEAT_COUNTS.map((seatCount) => ({
    seatCount,
    name: `${seatCount} seats, ${named}`,
  }));

  describe.each(tables)('the board a table of $name opens on', ({ seatCount }) => {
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
    const opened: { readonly scene: BoardScene; readonly framed: readonly FramedBoard[] }[] = [];

    beforeAll(() => {
      for (const map of maps) {
        const scene = composeOpening(map, 'start');
        opened.push({ scene, framed: frames.map((frame) => frameBoard(scene, frame)) });
      }
    });

    it('shows every tile, number and port whole and clear, with no piece', () => {
      for (const { framed } of opened) expect(framed.flatMap(listFaults)).toEqual([]);
    });

    it.each(pieces)('keeps them so with a %s on one, then the other, served corner', (sprite) => {
      for (const { scene, framed } of opened) {
        const settled = ([0, 1] as const).map((corner) =>
          standOnServedCorners(scene, sprite, corner),
        );
        expect(
          settled.flatMap((figures) =>
            framed.flatMap((empty) => listFaults(reopenWith(empty, figures))),
          ),
        ).toEqual([]);
      }
    });

    it('moors each port clear of the pirate wherever the board is large enough', () => {
      for (const { scene, framed } of expansions.includes('sea') ? opened : []) {
        for (const [index, port] of scene.layout.ports.entries()) {
          const { figures, outline } = sailPirateTo(scene, port.tile);
          for (const empty of framed)
            expect(measureHiddenByPirate(reopenWith(empty, figures), { index, outline })).toBe(0);
        }
      }
    });

    it('keeps them so among the pieces of a game under way', () => {
      const scene = composeOpening(settings, 'midgame');
      expect(frames.flatMap((frame) => listFaults(frameBoard(scene, frame)))).toEqual([]);
    });

    it('cuts no piece and no yellow disc under a chosen one, wherever it may stand', () => {
      for (const { scene, framed } of opened) {
        const outlines = listOutlinesOfEveryFigure(scene, pieces);
        for (const { board } of framed) {
          const frame = traceFrame(board.opened);
          const spills = outlines.map((outline) => measureSpill(outline, frame));
          expect(Math.max(...spills)).toBeLessThan(ROUNDING);
        }
      }
    });
  });
}
