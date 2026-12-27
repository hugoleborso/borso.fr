// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { projectPanels } from '@site/lib/game-screen.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StealSheet } from './StealSheet';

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

function listRobotFaces(within: string): readonly (string | undefined)[] {
  return [...document.querySelectorAll<SVGElement>(`${within} [data-robot-face]`)].map(
    (face) => face.dataset.robotFace,
  );
}

const translate = i18next.getFixedT(null, 'game');
const PANELS = projectPanels(makeFixtureCache());
const NAMES = ['Camille', 'Hugo', 'Robot', 'Inès'];

function nameOf(seat: number): string {
  return NAMES[seat] ?? '';
}

// @FollowsBlueprint test-component-render
describe('StealSheet', () => {
  it.each([
    [3, 'text-xs'],
    [2, 'text-sm'],
  ])('with %i cards in a row, writes every name in %s', (count, size) => {
    const victims = PANELS.filter((panel) => panel.seat !== 0).slice(0, count);
    mount(<StealSheet victims={victims} nameOf={nameOf} onSteal={vi.fn()} />);
    const names = [...document.querySelectorAll('section button span.wrap-anywhere')];
    expect(names).toHaveLength(count);
    for (const name of names) expect(name.className.split(' ')).toContain(size);
  });

  it('shows the robot victim alone by its face', () => {
    mount(<StealSheet victims={PANELS} nameOf={nameOf} onSteal={vi.fn()} />);
    expect(listRobotFaces('section')).toStrictEqual(['orange']);
  });

  it('offers one button per victim and steals from the tapped one', () => {
    const onSteal = vi.fn();
    const victims = PANELS.filter((panel) => panel.seat === 1 || panel.seat === 3);
    mount(<StealSheet victims={victims} nameOf={nameOf} onSteal={onSteal} />);
    expect(document.querySelectorAll('section button')).toHaveLength(2);
    press(
      translate('steal.from', {
        name: 'Inès',
        cards: translate('panel.cards', { count: victims[1]?.handCount }),
      }),
    );
    expect(onSteal).toHaveBeenCalledWith(3);
  });
});
