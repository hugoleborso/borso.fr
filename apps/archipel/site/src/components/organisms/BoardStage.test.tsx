import '@site/i18n/i18n.setup';
import { makeFixtureView } from '@site/lib/game-cache.test-utils';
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
    shownTypes: null,
    lastRoll: null,
    eventDie: null,
    pause: null,
    corner: { kind: 'roll', action: { type: 'roll' } },
    clock: null,
    isSpectating: false,
    spectatorCount: 0,
    refusal: null,
    reaction: null,
    onAction: vi.fn(),
    onCorner: vi.fn(),
    onOpenMenu: vi.fn(),
    ...change,
  };
}

// @FollowsBlueprint test-component-render
describe('BoardStage', () => {
  it('plays the corner action and opens the menu', () => {
    const props = stageProps({});
    mount(<BoardStage {...props} />);
    press(translate('corner.roll'));
    press(translate('menu.open'));
    expect(props.onCorner).toHaveBeenCalledOnce();
    expect(props.onOpenMenu).toHaveBeenCalledOnce();
  });

  it('leaves the corner inert while waiting on someone else', () => {
    mount(<BoardStage {...stageProps({ corner: { kind: 'wait' } })} />);
    expect(getButton(translate('corner.wait')).disabled).toBe(true);
  });

  it('shows the last dice, a refusal and a reaction', () => {
    mount(
      <BoardStage
        {...stageProps({
          lastRoll: [2, 5],
          refusal: { id: 1, refusal: 'not-your-turn', label: 'refused' },
          reaction: { id: 1, reaction: 'cheer', paint: paintPlayerColour('blue') },
        })}
      />,
    );
    expect(findLabelled(translate('dice.last', { total: 7 }))).not.toBeNull();
    expect(findLabelled('refused')).not.toBeNull();
    expect(document.querySelectorAll('[role=status]')).toHaveLength(2);
  });

  it('shows the event die beside the dice, the rush pause and the vote tally', () => {
    mount(
      <BoardStage
        {...stageProps({
          lastRoll: [3, 4],
          eventDie: 'barbarians',
          pause: 'seven',
          corner: { kind: 'voted', tally: { votes: 1, voters: 3 } },
        })}
      />,
    );
    expect(findLabelled(translate('dice.event.barbarians'))).not.toBeNull();
    expect(findLabelled(translate('pause.seven'))).not.toBeNull();
    expect(document.querySelector('[data-testid=corner-tally]')?.textContent).toBe('1/3');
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
