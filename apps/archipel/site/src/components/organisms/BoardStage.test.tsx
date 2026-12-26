// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeFixtureView } from '@site/lib/game-cache.test-utils';
import { stubWindowWidth } from '@site/lib/wide-table.test-utils';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { BoardStage } from './BoardStage';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

function mount(node: ReactNode): void {
  act(() => {
    stage.root?.render(node);
  });
}

function findLabelled(label: string): HTMLElement | null {
  return (
    [...document.querySelectorAll<HTMLElement>('[aria-label]')].find(
      (element) => element.getAttribute('aria-label') === label,
    ) ?? null
  );
}

function getButton(label: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].findLast(
    (button) => button.getAttribute('aria-label') === label || button.textContent === label,
  );
  if (found === undefined) throw new Error(`no button "${label}"`);
  return found;
}

function findBoard(): Element | null {
  return document.querySelector('svg[role=group]');
}

function press(label: string): void {
  act(() => {
    getButton(label).click();
  });
}

beforeEach(() => {
  const container = document.createElement('div');
  document.body.append(container);
  stage.container = container;
  stage.root = createRoot(container);
});

afterEach(() => {
  act(() => stage.root?.unmount());
  stage.container?.remove();
});

const JSDOM_ANIMATION_END = 'webkitAnimationEnd';

const translate = i18next.getFixedT(null, 'game');

function measureLaidOutBoard(): DOMRect {
  return DOMRect.fromRect({ x: 0, y: 0, width: 375, height: 400 });
}

beforeAll(() => {
  Element.prototype.getBoundingClientRect = measureLaidOutBoard;
});

function stageProps(
  change: Partial<ComponentProps<typeof BoardStage>>,
): ComponentProps<typeof BoardStage> {
  return {
    view: makeFixtureView(),
    seatColours: ['red', 'blue', 'orange', 'white'],
    manner: 'place',
    shownTypes: null,
    lastRoll: null,
    eventDie: null,
    isPaused: false,
    blockerMover: null,
    corner: { kind: 'roll', action: { type: 'roll' } },
    deadline: null,
    isSpectating: false,
    spectatorCount: 0,
    refusal: null,
    plans: [],
    awaited: null,
    reaction: null,
    onAction: vi.fn(),
    onCorner: vi.fn(),
    onOpenMenu: vi.fn(),
    onOpenReactions: vi.fn(),
    ...change,
  };
}

function rolledProps(
  revision: number,
  eventDie: 'trade' | null = null,
): ComponentProps<typeof BoardStage> {
  return stageProps({
    lastRoll: [2, 5],
    eventDie,
    view: makeFixtureView({ diceHistory: [{ revision, dice: [2, 5], eventDie, roller: 3 }] }),
  });
}

function findTumble(): Element | null {
  return document.querySelector('[data-tumbling-dice]');
}

function findCornerDice(): HTMLElement | null {
  return findLabelled(translate('dice.last', { total: 7 }));
}

function readCornerDieSize(): string | null | undefined {
  return findCornerDice()?.querySelector('[data-die]')?.getAttribute('width');
}

// @FollowsBlueprint test-component-render
describe('BoardStage', () => {
  it('plays the corner action, opens the menu and the reactions', () => {
    const props = stageProps({});
    mount(<BoardStage {...props} />);
    press(translate('corner.roll'));
    press(translate('menu.open'));
    press(translate('reaction.open'));
    expect(props.onCorner).toHaveBeenCalledOnce();
    expect(props.onOpenMenu).toHaveBeenCalledOnce();
    expect(props.onOpenReactions).toHaveBeenCalledOnce();
  });

  it('leaves the corner inert while waiting on someone else', () => {
    mount(<BoardStage {...stageProps({ corner: { kind: 'wait' } })} />);
    const corner = getButton(translate('corner.wait'));
    expect(corner.disabled).toBe(true);
    expect(corner.className).toContain('off-face');
    expect(corner.className).not.toMatch(/border|shadow/);
  });

  it('shows the last dice, a refusal and a reaction', () => {
    mount(
      <BoardStage
        {...stageProps({
          lastRoll: [2, 5],
          refusal: { id: 1, refusal: 'not-your-turn', label: 'refused', spot: null },
          reaction: { id: 1, reaction: 'cheer', paint: paintPlayerColour('blue') },
        })}
      />,
    );
    expect(findLabelled(translate('dice.last', { total: 7 }))).not.toBeNull();
    expect(findLabelled('refused')).not.toBeNull();
    expect(document.querySelectorAll('[role=status]')).toHaveLength(2);
  });

  it('draws a refused build on its corner or edge, and keeps the refusal read aloud', () => {
    const [vertex] = stageProps({}).view.board.vertices;
    const [edge] = stageProps({}).view.board.edges;
    if (vertex === undefined || edge === undefined) throw new Error('no spot');
    for (const spot of [
      { kind: 'vertex', vertex: vertex.id },
      { kind: 'edge', edge: edge.id },
    ] as const) {
      mount(
        <BoardStage
          {...stageProps({ refusal: { id: 2, refusal: 'spot-taken', label: 'taken', spot } })}
        />,
      );
      expect(document.querySelector('[data-refused-spot=spot-taken]')).not.toBeNull();
      expect(findLabelled('taken')?.className).toContain('sr-only');
    }
    mount(
      <BoardStage
        {...stageProps({
          refusal: { id: 3, refusal: 'spot-taken', label: 'taken', spot: null },
        })}
      />,
    );
    expect(document.querySelector('[data-refused-spot]')).toBeNull();
    expect(findLabelled('taken')?.className).not.toContain('sr-only');
  });

  it('shows the piece a refusal is about on a light badge, where every player colour reads', () => {
    const refusal = { id: 4, refusal: 'distance-rule', label: 'close', spot: null } as const;
    mount(<BoardStage {...stageProps({ refusal })} />);
    const badge = findLabelled('close');
    expect(badge?.className).toContain('bg-parchment-light');
    expect(badge?.querySelector('[data-figure-icon=settlement]')).not.toBeNull();
  });

  it('keeps the board, its zoom and its place through two refusals', () => {
    const refuse = (id: number) =>
      stageProps({ refusal: { id, refusal: 'spot-taken', label: 'taken', spot: null } });
    mount(<BoardStage {...stageProps({})} />);
    const board = findBoard();
    expect(board).not.toBeNull();
    mount(<BoardStage {...refuse(1)} />);
    expect(findBoard()).toBe(board);
    const first = board?.closest('[class*=animate-shake]')?.className;
    mount(<BoardStage {...refuse(2)} />);
    expect(findBoard()).toBe(board);
    expect(board?.closest('[class*=animate-shake]')?.className).not.toBe(first);
  });

  it('shows the event die beside the dice, the rush pause and the vote tally', () => {
    mount(
      <BoardStage
        {...stageProps({
          lastRoll: [3, 4],
          eventDie: 'barbarians',
          isPaused: true,
          corner: { kind: 'voted', tally: { votes: 1, voters: 3 } },
        })}
      />,
    );
    expect(findLabelled(translate('dice.event.barbarians'))).not.toBeNull();
    expect(findLabelled(translate('pause'))).not.toBeNull();
    expect(document.querySelector('[data-testid=corner-tally]')?.textContent).toBe('1/3');
    expect(document.querySelector('[data-testid=blocker-mover]')).toBeNull();
  });

  it('shows the colour of the seat that moves the blocker in the pause chip', () => {
    mount(
      <BoardStage {...stageProps({ isPaused: true, blockerMover: paintPlayerColour('blue') })} />,
    );
    const mover = document.querySelector('[data-pause] [data-testid=blocker-mover] span');
    expect(mover?.getAttribute('style')).toContain('background-color');
  });

  it('tumbles a new roll of anyone over the board on its faces, then lets the corner keep it', () => {
    mount(<BoardStage {...rolledProps(4)} />);
    expect(findTumble()).toBeNull();
    mount(<BoardStage {...rolledProps(9, 'trade')} />);
    const tumble = findTumble();
    expect(tumble?.className).toContain('motion-reduce:hidden');
    expect(tumble?.getAttribute('aria-hidden')).toBe('true');
    const fronts = [...(tumble?.querySelectorAll('[class*=animate-die-tumble]') ?? [])].map(
      (cube) => {
        const [front] = cube.querySelectorAll<HTMLElement>('[data-die], [data-icon]');
        return front?.dataset.die ?? front?.dataset.icon;
      },
    );
    expect(fronts).toStrictEqual(['2', '5', 'track.trade']);
    expect(findCornerDice()?.closest('.animate-dice-arrive')).not.toBeNull();
    const cube = tumble?.querySelector('[class*=animate-die-tumble]');
    act(() => {
      cube?.dispatchEvent(new Event(JSDOM_ANIMATION_END, { bubbles: true }));
    });
    expect(findTumble()).not.toBeNull();
    act(() => {
      tumble?.dispatchEvent(new Event(JSDOM_ANIMATION_END, { bubbles: true }));
    });
    expect(findTumble()).toBeNull();
    expect(findCornerDice()?.closest('.animate-dice-arrive')).toBeNull();
    mount(<BoardStage {...rolledProps(12)} />);
    expect(findTumble()).not.toBeNull();
  });

  it('shows the last roll at 44 px on a wide table and at 34 px on a phone', () => {
    stubWindowWidth(1023);
    mount(<BoardStage {...stageProps({ lastRoll: [2, 5], eventDie: 'trade' })} />);
    expect(readCornerDieSize()).toBe('34');
    mount(null);
    stubWindowWidth(1024);
    mount(<BoardStage {...stageProps({ lastRoll: [2, 5], eventDie: 'trade' })} />);
    expect(readCornerDieSize()).toBe('44');
    vi.unstubAllGlobals();
  });

  it('counts the spectators for the players, and only when someone watches', () => {
    mount(<BoardStage {...stageProps({ spectatorCount: 3 })} />);
    expect(findLabelled(translate('spectators', { count: 3 }))?.textContent).toBe('3');
  });

  it('replaces the corner with a spectator badge', () => {
    mount(<BoardStage {...stageProps({ isSpectating: true, spectatorCount: 2 })} />);
    expect(findLabelled(translate('spectating'))?.textContent).toBe('2');
    expect(findLabelled(translate('spectators', { count: 2 }))).toBeNull();
    expect(findLabelled(translate('corner.roll'))).toBeNull();
  });
});
