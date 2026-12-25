// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { playCombinationGame } from '@domain/combinations/combination-game.test-utils';
import type { GameState } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { layOutBoard } from '@site/lib/board/board-layout.core';
import { formatShore } from '@site/lib/board/board-shore.utils';
import { measureClash } from '@site/lib/board/board-shape.utils';
import { cutFigureBody } from '@site/lib/board/figure-atlas.core';
import { standPorts } from '@site/lib/board/port-placing.core';
import { readDecisionMoment } from '@site/lib/decision-moment.core';
import type { GameCache } from '@site/lib/game-cache.core';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { stubWindowWidth } from '@site/lib/wide-table.test-utils';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { reduceAll } from '@domain/reduce.core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listUpright, placeFigures } from './board-figures.core';
import { buildFixtureView } from './board-fixtures.core';
import { frameOpening, openBoard } from './board-opening.core';
import { composeBoardScene } from './board-scene.core';
import { GameScreen } from './GameScreen';
import { ReplayPlayer } from './replay/ReplayPlayer';

vi.mock('@site/lib/board/board-layout.core', { spy: true });
vi.mock('@site/lib/board/board-shore.utils', { spy: true });
vi.mock('@site/lib/board/figure-atlas.core', { spy: true });
vi.mock('@site/lib/board/port-placing.core', { spy: true });
vi.mock('@site/lib/board/board-shape.utils', { spy: true });
vi.mock('@site/lib/decision-moment.core', { spy: true });
vi.mock('./board-figures.core', { spy: true });
vi.mock('./board-opening.core', { spy: true });

const PHONE = 375;
const NOW = Date.parse('2026-12-21T10:00:00.000Z');
const DEADLINE = '2026-12-21T10:01:30.000Z';
const translate = i18next.getFixedT(null, 'game');
const translateReplay = i18next.getFixedT(null, 'replay');

const NO_WORK = {
  layouts: 0,
  figureLists: 0,
  openings: 0,
  portSearches: 0,
  drawings: 0,
  bodies: 0,
  shores: 0,
};

function countBoardWork(during: () => void) {
  vi.clearAllMocks();
  during();
  return {
    layouts: vi.mocked(layOutBoard).mock.calls.length,
    figureLists: vi.mocked(placeFigures).mock.calls.length,
    openings: vi.mocked(openBoard).mock.calls.length,
    portSearches: vi.mocked(standPorts).mock.calls.length,
    drawings: vi.mocked(listUpright).mock.calls.length,
    bodies: vi.mocked(cutFigureBody).mock.calls.length,
    shores: vi.mocked(formatShore).mock.calls.length,
  };
}

function openGame(change: Partial<SeatView> = {}, cacheChange: Partial<GameCache> = {}) {
  const midgame = buildFixtureView('large-sea', 'midgame');
  const deadlines = [{ kind: 'turn-timer' as const, seat: 0, at: DEADLINE }];
  const view: SeatView = { ...midgame, phase: 'main', deadlines, ...change };
  const cache = makeFixtureCache({ view, ...cacheChange });
  const client = new QueryClient();
  const draw = (shown: GameCache) => (
    <QueryClientProvider client={client}>
      <GameScreen cache={shown} token="seat-token" />
    </QueryClientProvider>
  );
  const { rerender } = render(draw(cache));
  return { cache, receive: (next: GameCache) => rerender(draw(structuredClone(next))) };
}

function press(label: string): void {
  fireEvent.click(screen.getByRole('button', { name: label }));
}

function passSeconds(seconds: number): void {
  act(() => {
    vi.advanceTimersByTime(seconds * 1_000);
  });
}

function readClock(): string | undefined {
  return screen.queryByText(/^\d+:\d\d$/u, { selector: 'span' })?.textContent;
}

function readPieces({ buildings, roads, blocker }: GameState): string {
  return JSON.stringify([buildings, roads, blocker]);
}

beforeAll(() => {
  Element.prototype.getBoundingClientRect = () =>
    DOMRect.fromRect({ x: 0, y: 0, width: 375, height: 400 });
});

beforeEach(() => {
  stubWindowWidth(PHONE);
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

// @FollowsBlueprint test-component-render
describe('the work a board costs the game screen', () => {
  it('is nothing when only the time moves, for a player as for a spectator', () => {
    for (const [viewer, clocks] of [
      [{ kind: 'seat', seat: 0 }, ['1:30', '1:27']],
      [{ kind: 'spectator' }, [undefined, undefined]],
    ] as const) {
      openGame({ viewer });
      const before = readClock();
      const work = countBoardWork(() => passSeconds(3));
      expect([before, readClock()]).toEqual(clocks);
      expect(work).toEqual(NO_WORK);
      expect(readDecisionMoment).not.toHaveBeenCalled();
      cleanup();
    }
  });

  it('is nothing when a sheet opens or a card is lifted', () => {
    openGame({
      viewer: { kind: 'seat', seat: 0 },
      turn: { seat: 0, number: 12, hasRolled: true, buildWindow: null },
      ownHand: {
        hand: { wood: 2 },
        developmentCards: {},
        developmentCardsBoughtThisTurn: {},
        progressCards: null,
        peek: null,
      },
    });
    expect(countBoardWork(() => press(translate('menu.open')))).toEqual(NO_WORK);
    expect(screen.getByRole('dialog', { name: translate('menu.title') })).toBeDefined();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    const card = document.querySelector('button[data-card=wood]');
    if (card === null) throw new Error('no wood card');
    expect(countBoardWork(() => fireEvent.click(card))).toEqual(NO_WORK);
    expect(document.querySelector('[data-testid=trade-tray]')).not.toBeNull();
  });

  it('is nothing when the server sends a trade, a hand or a line of the log', () => {
    const { cache, receive } = openGame();
    const offer = {
      id: 4,
      from: 1,
      give: { wood: 1 },
      receive: { ore: 1 },
      recipients: [0],
      answers: [],
      expiresAt: null,
    };
    const view = { ...cache.view, revision: cache.view.revision + 1, trades: [offer] };
    expect(countBoardWork(() => receive({ ...cache, view, spectatorCount: 3 }))).toEqual(NO_WORK);
  });

  it('is one search of the ports and one new figure when a piece is placed', () => {
    const { cache, receive } = openGame();
    const { roads, board, revision } = cache.view;
    const free = board.edges.find((edge) => roads.every((road) => road.edge !== edge.id));
    if (free === undefined) throw new Error('no free edge');
    const view = {
      ...cache.view,
      revision: revision + 1,
      roads: [...roads, { edge: free.id, seat: 0 }],
    };
    const work = countBoardWork(() => receive({ ...cache, view }));
    expect(work).toEqual({
      layouts: 0,
      figureLists: 1,
      openings: 1,
      portSearches: 1,
      drawings: expect.any(Number),
      bodies: expect.any(Number),
      shores: 0,
    });
    const drawnBodies = vi.mocked(cutFigureBody).mock.calls.filter(([, colour]) => colour !== null);
    expect(drawnBodies).toHaveLength(1);
    expect(frameOpening).not.toHaveBeenCalled();
  });
});

describe('the search of the ports', () => {
  const MOST_CLASHES_MEASURED_PER_PORT = 12_000;

  it('measures each port against the shapes near it alone, with a city on every corner it serves', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    const cities = view.board.ports.flatMap(({ vertices }, index) =>
      vertices.map((vertex) => ({ vertex, seat: index % 6, kind: 'city' as const })),
    );
    const scene = composeBoardScene({
      view: { ...view, buildings: cities },
      seatColours: [],
      shownTypes: null,
      movingFrom: null,
    });
    vi.clearAllMocks();
    const { ports } = openBoard(scene, { left: 0, top: 0, width: 359, height: 276 });
    expect(ports).toHaveLength(view.board.ports.length);
    const measured = vi.mocked(measureClash).mock.calls.length;
    expect(measured).toBeGreaterThanOrEqual(ports.length);
    expect(measured).toBeLessThan(ports.length * MOST_CLASHES_MEASURED_PER_PORT);
  });
});

describe('the work a board costs the replay', () => {
  const GAME = playCombinationGame({ settings: {}, seed: 9, inspect: () => undefined });
  const STEPS = 60;

  it('is one search of the ports for each step that moves a piece, and none for the others', () => {
    render(
      <ReplayPlayer
        source={{ code: 'KX7PQ', settings: GAME.initial.settings, records: GAME.records }}
        seats={[]}
        keyRevisions={[]}
        onBack={vi.fn()}
      />,
    );
    const idle = countBoardWork(() => {
      press(translateReplay('speed', { speed: 1 }));
      fireEvent.click(screen.getByRole('button', { name: /^(Turn|Tour)/u }));
    });
    expect(idle).toEqual(NO_WORK);
    const states = GAME.records
      .slice(0, STEPS + 1)
      .map((_, index) => readPieces(reduceAll(GAME.initial, GAME.records.slice(0, index + 1))));
    const moves = states.slice(1).filter((pieces, index) => pieces !== states[index]);
    expect(moves.length).toBeLessThan(STEPS);
    const work = countBoardWork(() => {
      for (let step = 0; step < STEPS; step += 1) press(translateReplay('next'));
    });
    expect(work.portSearches).toBe(moves.length);
    expect(work.layouts).toBe(0);
  });
});
