// @vitest-environment jsdom
import type { Action } from '@domain/action.types';
import { isLandTile } from '@domain/board/coast.core';
import type { SeatView } from '@domain/views/seat-view.types';
import '@site/i18n/i18n.setup';
import type { Point } from '@site/lib/board/board-geometry.core';
import { SEEN_DEPTH } from '@site/lib/board/board-tilt.utils';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { Board } from './Board';
import { buildFixtureView } from './board-fixtures.core';
import { openBoard } from './board-opening.core';
import { composeBoardScene } from './board-scene.core';
import { computeFit } from './board-viewport.core';

const VIEWPORT = { left: 0, top: 0, width: 375, height: 400 };

function measureLaidOutBoard(): DOMRect {
  return DOMRect.fromRect({ x: VIEWPORT.left, y: VIEWPORT.top, ...VIEWPORT });
}

function ignorePointerCapture(): undefined {
  return undefined;
}

beforeAll(() => {
  Element.prototype.getBoundingClientRect = measureLaidOutBoard;
  Element.prototype.setPointerCapture = ignorePointerCapture;
});

function toClient(view: SeatView, position: Point): Point {
  const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
  const { opened } = openBoard(scene, VIEWPORT);
  const fit = computeFit(opened, VIEWPORT);
  return {
    x: fit.offsetX + (position.x - opened.left) * fit.pixelsPerUnit,
    y: fit.offsetY + (position.y - opened.top) * fit.pixelsPerUnit,
  };
}

function dispatchPointer(type: string, client: Point, pointerId = 1): void {
  const event = new MouseEvent(type, { bubbles: true, clientX: client.x, clientY: client.y });
  Object.defineProperty(event, 'pointerId', { value: pointerId });
  act(() => {
    document.querySelector('svg[role=group]')?.dispatchEvent(event);
  });
}

function tap(client: Point): void {
  dispatchPointer('pointerdown', client);
  dispatchPointer('pointerup', client);
}

function readViewBox(): string | null | undefined {
  return document.querySelector('svg[role=group]')?.getAttribute('viewBox');
}

function readButtonLabels(): (string | null)[] {
  return [...document.querySelectorAll('svg g[role=button]')].map((button) =>
    button.getAttribute('aria-label'),
  );
}

function listPortsDrawnAfter(element: Element | null): Element[] {
  if (element === null) throw new Error('nothing to compare the ports with');
  return [...document.querySelectorAll('[data-port]')].filter(
    (port) => element.compareDocumentPosition(port) === Node.DOCUMENT_POSITION_FOLLOWING,
  );
}

function countChoices(): number {
  return document.querySelectorAll('[data-testid=board-choice] button').length;
}

function press(label: string): void {
  const button = [...document.querySelectorAll('[data-testid=board-choice] button')].find(
    (candidate) => candidate.getAttribute('aria-label') === label,
  );
  act(() => {
    button?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

const FAR_FROM_LAND = { x: -40, y: -40 };

function promote(...defenders: number[]): Action {
  return { type: 'play-progress-card', card: { kind: 'free-promotions', defenders } };
}

function readShade(wall: Element | null | undefined): number {
  return Number(/black (?<share>[\d.]+)%/u.exec(wall?.getAttribute('style') ?? '')?.groups?.share);
}

// @FollowsBlueprint test-component-render
describe('Board', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(async () => {
    await i18next.changeLanguage('en');
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  function render(view: SeatView, onAction = vi.fn()) {
    act(() => root.render(<Board view={view} onAction={onAction} />));
    return { onAction };
  }

  it.each(['base', 'base-sea', 'large-sea', 'cities'] as const)(
    'lays two piers from the ship of every port of the %s map over the land, under its numbers',
    (name) => {
      const view = buildFixtureView(name, 'midgame');
      render(view);
      const drawn = [
        ...document.querySelectorAll('[data-tile], [data-token], [data-testid=port-piers]'),
      ];
      const ranks = drawn.map((part) => {
        if (part.hasAttribute('data-tile')) return 'tile';
        return part.hasAttribute('data-token') ? 'token' : 'piers';
      });
      expect(ranks.filter((rank) => rank === 'piers')).toHaveLength(view.board.ports.length);
      expect(ranks.lastIndexOf('tile')).toBeLessThan(ranks.indexOf('piers'));
      expect(ranks.lastIndexOf('piers')).toBeLessThan(ranks.indexOf('token'));
      for (const piers of document.querySelectorAll('[data-testid=port-piers] path'))
        expect(piers.getAttribute('d')?.match(/M/gu)).toHaveLength(2);
    },
  );

  it('moors one ship per port, whose sail carries its rate, and its resource when it has one', () => {
    const view = buildFixtureView('base', 'midgame');
    render(view);
    const ports = [...document.querySelectorAll('[data-port]')];
    expect(ports).toHaveLength(view.board.ports.length);
    for (const port of ports) {
      const isGeneric = port.getAttribute('data-port') === 'generic';
      expect(port.querySelectorAll('image')).toHaveLength(1);
      expect(port.querySelector('text')?.textContent).toBe(isGeneric ? '3:1' : '2:1');
      expect(port.querySelectorAll('[data-icon^=resource]')).toHaveLength(isGeneric ? 0 : 1);
    }
  });

  it('lays tiles, coast, numbers and piers on the ground the camera of the pieces sees', () => {
    render(buildFixtureView('base', 'midgame'));
    for (const lying of ['[data-shore]', '[data-token] g', '[data-testid=port-piers] path']) {
      const parts = [...document.querySelectorAll(lying)];
      expect(parts.length).toBeGreaterThan(0);
      for (const part of parts) {
        const plane = part.closest('[transform]')?.getAttribute('transform');
        expect(plane).toContain(`scale(1 ${Number(SEEN_DEPTH.toFixed(4))})`);
      }
    }
    for (const face of document.querySelectorAll('[data-token] ellipse')) {
      const [across, down] = ['rx', 'ry'].map((name) => Number(face.getAttribute(name)));
      expect((down ?? 0) / (across ?? 1)).toBeCloseTo(SEEN_DEPTH);
    }
  });

  it('lays the sand of all the land under every terrain, and gives every number a side', () => {
    render(buildFixtureView('base', 'midgame'));
    const layers = [...document.querySelectorAll('[data-sand], [data-tile]')].map(
      (part) => part.getAttribute('data-sand') ?? 'terrain',
    );
    expect(layers).toEqual([
      'beach',
      'sand',
      'shade',
      ...Array.from({ length: 19 }, () => 'terrain'),
    ]);
    for (const layer of document.querySelectorAll('[data-sand]'))
      expect(layer.querySelectorAll('image')).toHaveLength(19);
    for (const token of document.querySelectorAll('[data-token]'))
      expect(token.querySelectorAll('[data-chip-side]')).toHaveLength(1);
  });

  it('gives a hidden tile a wall to the left lighter than its wall to the right', () => {
    render(buildFixtureView('large-sea', 'midgame'));
    const hidden = [...document.querySelectorAll('[data-tile=hidden]')];
    expect(hidden.length).toBeGreaterThan(0);
    for (const tile of hidden) {
      const [left, right] = ['left', 'right'].map((side) =>
        tile.querySelector(`[data-wall=${side}]`),
      );
      expect(readShade(left)).toBeLessThan(readShade(right));
    }
  });

  it('names each port by its resource and its rate, whether or not its icon fits', () => {
    const view = buildFixtureView('base', 'midgame');
    render(view);
    const spoken = [...document.querySelectorAll('[data-port]')].map((port) =>
      port.getAttribute('aria-label'),
    );
    expect(spoken).toContain('Port, 3 for 1');
    expect(spoken).toContain('Port for wood, 2 for 1');
  });

  it('draws every land tile, its number token, the ports and the robber, with no text but numbers', () => {
    const view = buildFixtureView('base', 'midgame');
    render(view);
    expect(document.querySelector('svg[role=group]')?.getAttribute('aria-label')).toBe(
      'Game board',
    );
    expect(document.querySelectorAll('[data-tile]')).toHaveLength(19);
    expect(document.querySelectorAll('[data-token]')).toHaveLength(18);
    expect(document.querySelectorAll('[data-port]')).toHaveLength(view.board.ports.length);
    expect(document.querySelectorAll('[data-figure=blocker]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-figure=settlement], [data-figure=city]')).toHaveLength(
      view.buildings.length,
    );
    expect(document.querySelectorAll('[data-figure^=road]')).toHaveLength(view.roads.length);
    const words = [...document.querySelectorAll('text')].map((text) => text.textContent);
    expect(words.every((word) => /^[\d:]+$/.test(word))).toBe(true);
  });

  it('offers every settlement corner alike, with no score, and plays the one a tap lands near', () => {
    const view = buildFixtureView('base', 'setup');
    const { onAction } = render(view);
    expect(document.querySelectorAll('[data-corner-mark=open]')).toHaveLength(
      view.legalActions.length,
    );
    expect(document.querySelectorAll('[data-corner-mark] text')).toHaveLength(0);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const spot = scene.marks.rounds[0];
    const client = toClient(view, spot?.at ?? { x: 0, y: 0 });
    tap({ x: client.x + 3, y: client.y - 2 });
    expect(onAction).not.toHaveBeenCalled();
    press('Build a settlement here');
    expect(onAction).toHaveBeenCalledWith(spot?.target?.actions[0]);
  });

  it('dims the board around the tiles the robber may go to, and lifts the one it is sent to', () => {
    const base = buildFixtureView('base', 'midgame');
    const [first = 0, second = 0] = base.board.tiles.filter(isLandTile).map((tile) => tile.id);
    const robber: Action = { type: 'move-blocker', blocker: 'blocker', tile: first };
    const legalActions: Action[] = [robber, { ...robber, tile: second }];
    const view = { ...base, legalActions };
    render(view);
    expect(document.querySelectorAll('[data-veil]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-tile-mark=possible]')).toHaveLength(2);
    act(() => root.render(<Board view={view} onAction={vi.fn()} awaited={robber} />));
    expect(document.querySelectorAll('[data-tile-mark=possible]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-tile-mark=chosen] [data-tile]')).toHaveLength(1);
  });

  it('lights the sea the pirate is sent to, with no tile lifted out of the water', () => {
    const base = buildFixtureView('large-sea', 'midgame');
    const [first = 0, second = 0] = base.board.ports.map((port) => port.tile);
    const pirate: Action = { type: 'move-blocker', blocker: 'pirate', tile: first };
    const view = { ...base, legalActions: [pirate, { ...pirate, tile: second }] };
    act(() => root.render(<Board view={view} onAction={vi.fn()} awaited={pirate} />));
    expect(document.querySelectorAll('[data-tile-mark=possible]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-tile-mark=chosen]')).toHaveLength(1);
    expect(document.querySelectorAll('[data-tile-mark=chosen] [data-tile]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-port]')).toHaveLength(view.board.ports.length);
  });

  it('draws the ships of the ports among the pieces, the nearest to the eye last', () => {
    const view = buildFixtureView('large-sea', 'midgame');
    render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const ships = openBoard(scene, VIEWPORT).ports.map(({ ship }) => ship.y);
    const furthest = Math.max(...scene.figures.standing.map(({ at }) => at.y));
    const after = listPortsDrawnAfter(
      [...document.querySelectorAll('[data-figure]')].at(-1) ?? null,
    );
    expect(after).toHaveLength(ships.filter((depth) => depth > furthest).length);
  });

  it('keeps the road that waits for its confirmation lit, with nothing left to press', () => {
    const view = { ...buildFixtureView('base', 'midgame'), legalActions: [] };
    act(() =>
      root.render(
        <Board view={view} onAction={vi.fn()} awaited={{ type: 'place-road', edge: 4 }} />,
      ),
    );
    expect(document.querySelectorAll('[data-edge-mark=chosen]')).toHaveLength(1);
    expect(readButtonLabels()).toEqual([]);
  });

  it('draws every road before any standing figure, so none paints over a building', () => {
    render(buildFixtureView('large-sea', 'midgame'));
    const drawn = [...document.querySelectorAll('[data-figure]')].map((figure) =>
      figure.getAttribute('data-figure')?.startsWith('road'),
    );
    expect(drawn.lastIndexOf(true)).toBeLessThan(drawn.indexOf(false));
  });

  it('names each target for a screen reader and plays it from the keyboard', () => {
    const view = buildFixtureView('base', 'setup');
    const { onAction } = render(view);
    const [button] = document.querySelectorAll('[role=button]');
    expect(button?.getAttribute('aria-label')).toMatch(/^Build a settlement here$/);
    act(() => {
      button?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
    });
    expect(onAction).not.toHaveBeenCalled();
    act(() => {
      button?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    });
    expect(onAction).not.toHaveBeenCalled();
    press('Build a settlement here');
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('moves a figure in two taps, and drops the move when the source is tapped again', () => {
    const base = buildFixtureView('base', 'setup');
    const moves: Action[] = [
      { type: 'move-defender', from: 1, to: 2 },
      { type: 'move-defender', from: 1, to: 8 },
    ];
    const view = { ...base, legalActions: moves };
    const { onAction } = render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const source = scene.layout.vertices.get(1) ?? { x: 0, y: 0 };
    const destination = scene.layout.vertices.get(2) ?? { x: 0, y: 0 };
    const [sourceLabel] = readButtonLabels();
    tap(toClient(view, source));
    expect(readButtonLabels()).toEqual(['Cancel', 'Move here', 'Move here']);
    tap(toClient(view, source));
    expect(readButtonLabels()).toEqual([sourceLabel]);
    expect(onAction).not.toHaveBeenCalled();
    tap(toClient(view, source));
    tap(toClient(view, destination));
    expect(onAction).toHaveBeenCalledWith(moves[0]);
  });

  it('keeps a move under way while other seats play, and drops it for good once it is no longer legal', () => {
    const base = { ...buildFixtureView('base', 'setup'), turn: null };
    const legalActions: Action[] = [{ type: 'move-defender', from: 1, to: 2 }];
    const view: SeatView = { ...base, legalActions };
    render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const idle = readButtonLabels();
    tap(toClient(view, scene.layout.vertices.get(1) ?? { x: 0, y: 0 }));
    expect(readButtonLabels()).toEqual(['Cancel', 'Move here']);
    render({ ...view, revision: view.revision + 1 });
    expect(readButtonLabels()).toEqual(['Cancel', 'Move here']);
    render({ ...view, revision: view.revision + 2, legalActions: [] });
    render({ ...view, revision: view.revision + 3 });
    expect(readButtonLabels()).toEqual(idle);
  });

  it('keeps an open choice while other seats play, with the actions still legal, and closes it for good without any', () => {
    const base = { ...buildFixtureView('base', 'setup'), turn: null };
    const wall: Action = { type: 'build-city-wall', vertex: 5 };
    const view: SeatView = { ...base, legalActions: [{ type: 'place-city', vertex: 5 }, wall] };
    render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    tap(toClient(view, scene.layout.vertices.get(5) ?? { x: 0, y: 0 }));
    const open = countChoices();
    expect(open).toBeGreaterThan(0);
    render({ ...view, revision: view.revision + 1 });
    expect(countChoices()).toBe(open);
    render({ ...view, revision: view.revision + 2, legalActions: [wall] });
    expect(countChoices()).toBe(open - 1);
    render({ ...view, revision: view.revision + 3, legalActions: [] });
    render({ ...view, revision: view.revision + 4 });
    expect(countChoices()).toBe(0);
  });

  it('offers a choice when one spot carries several actions, and plays the one picked', () => {
    const base = buildFixtureView('base', 'setup');
    const actions: Action[] = [
      { type: 'place-city', vertex: 5 },
      { type: 'build-city-wall', vertex: 5 },
    ];
    const view = { ...base, legalActions: actions };
    const { onAction } = render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    tap(toClient(view, scene.layout.vertices.get(5) ?? { x: 0, y: 0 }));
    expect(onAction).not.toHaveBeenCalled();
    press('Build a city wall here');
    expect(onAction).toHaveBeenCalledWith(actions[1]);
    expect(countChoices()).toBe(0);
  });

  it('closes the choice by Escape and by a press on the board, as every sheet closes', () => {
    const base = buildFixtureView('base', 'setup');
    const actions: Action[] = [
      { type: 'place-city', vertex: 5 },
      { type: 'build-city-wall', vertex: 5 },
    ];
    const view = { ...base, legalActions: actions };
    const { onAction } = render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const spot = toClient(view, scene.layout.vertices.get(5) ?? { x: 0, y: 0 });
    tap(spot);
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(countChoices()).toBe(0);
    tap(spot);
    expect(countChoices()).toBe(2);
    tap(toClient(view, FAR_FROM_LAND));
    expect(countChoices()).toBe(0);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('starts a move from a spot that also moves, and closes the choice on a press elsewhere', () => {
    const base = buildFixtureView('base', 'setup');
    const actions: Action[] = [
      { type: 'promote-defender', vertex: 5 },
      { type: 'move-defender', from: 5, to: 6 },
    ];
    const view = { ...base, legalActions: actions };
    const { onAction } = render(view);
    const scene = composeBoardScene({ view, seatColours: [], shownTypes: null, movingFrom: null });
    const spot = toClient(view, scene.layout.vertices.get(5) ?? { x: 0, y: 0 });
    tap(spot);
    tap(toClient(view, FAR_FROM_LAND));
    expect(countChoices()).toBe(0);
    tap(spot);
    press('Move from here');
    tap(toClient(view, scene.layout.vertices.get(6) ?? { x: 0, y: 0 }));
    expect(onAction).toHaveBeenCalledWith(actions[1]);
  });

  it('offers one more defender for the promotions of a card, then names the second as a promotion', () => {
    const view = {
      ...buildFixtureView('base', 'setup'),
      legalActions: [promote(1), promote(2), promote(1, 2), promote(2, 1)],
    };
    const { onAction } = render(view);
    const activate = (label: string) => {
      const target = [...document.querySelectorAll('svg [role=button]')].find(
        (candidate) => candidate.getAttribute('aria-label') === label,
      );
      act(() => {
        target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
    };
    activate('Play the card here');
    const more = document.querySelector('button[aria-label="Promote one more knight"]');
    expect(more?.querySelector('[data-icon="ui.increase"]')).not.toBeNull();
    press('Promote one more knight');
    activate('Promote this knight too');
    expect(onAction).toHaveBeenCalledWith(promote(1, 2));
  });

  it('zooms with the wheel, pans with a drag that plays nothing, and forgets a cancelled touch', () => {
    const view = buildFixtureView('base', 'setup');
    const { onAction } = render(view);
    const whole = readViewBox();
    act(() => {
      document
        .querySelector('svg[role=group]')
        ?.dispatchEvent(
          new WheelEvent('wheel', { bubbles: true, deltaY: -400, clientX: 187, clientY: 200 }),
        );
    });
    const zoomed = readViewBox();
    expect(zoomed).not.toBe(whole);
    dispatchPointer('pointerdown', { x: 100, y: 200 });
    dispatchPointer('pointermove', { x: 160, y: 200 });
    dispatchPointer('pointerup', { x: 160, y: 200 });
    expect(readViewBox()).not.toBe(zoomed);
    dispatchPointer('pointerdown', { x: 100, y: 200 }, 2);
    dispatchPointer('pointercancel', { x: 100, y: 200 }, 2);
    expect(onAction).not.toHaveBeenCalled();
  });

  it('draws no tile for the sea, but hidden tiles, ships and the pirate on a sea board, and defenders on a cities board', () => {
    const seaView = buildFixtureView('large-sea', 'midgame');
    render(seaView);
    expect(document.querySelectorAll('[data-tile=sea]')).toHaveLength(0);
    expect(document.querySelectorAll('[data-tile=hidden]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-figure=ship]')).toHaveLength(
      seaView.sea?.ships.length ?? 0,
    );
    expect(document.querySelectorAll('[data-figure=pirate]')).toHaveLength(
      seaView.sea?.pirate === null ? 0 : 1,
    );
    const citiesView = buildFixtureView('cities', 'midgame');
    const [city] = citiesView.buildings;
    render({
      ...citiesView,
      cities:
        citiesView.cities === null
          ? null
          : {
              ...citiesView.cities,
              cityWalls: [city?.vertex ?? 0],
              merchant: { tile: 6, seat: 1 },
            },
    });
    expect(document.querySelectorAll('[data-merchant] [data-icon="marker.merchant"]')).toHaveLength(
      1,
    );
    const drawn = [...document.querySelectorAll('[data-merchant], [data-figure]')];
    expect(drawn.at(-1)?.hasAttribute('data-merchant')).toBe(true);
    expect(document.querySelectorAll('[data-figure$=defender]').length).toBeGreaterThan(0);
    expect(document.querySelectorAll('[data-figure=walled-city]')).toHaveLength(1);
  });
});
