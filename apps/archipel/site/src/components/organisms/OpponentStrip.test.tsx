import '@site/i18n/i18n.setup';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { projectPanels } from '@site/lib/game-screen.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { OpponentStrip } from './OpponentStrip';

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

const translate = i18next.getFixedT(null, 'game');
const PANELS = projectPanels(makeFixtureCache()).filter((panel) => panel.seat !== 0);
const NAMES = ['Camille', 'Hugo', 'Robot', 'Inès'];

function nameOf(seat: number): string {
  return NAMES[seat] ?? '';
}

function labelOf(seat: number): string {
  const panel = PANELS.find((candidate) => candidate.seat === seat);
  return translate('panel.label', {
    name: nameOf(seat),
    points: panel?.points,
    cards: panel?.handCount,
  });
}

// @FollowsBlueprint test-component-render
describe('OpponentStrip', () => {
  it('shows each opponent at rest and toggles the tapped one', () => {
    const onToggle = vi.fn();
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={null}
        onToggle={onToggle}
        isSpectating={false}
      />,
    );
    expect(document.body.textContent).toContain('Hugo');
    expect(document.body.textContent).toContain('Inès');
    press(labelOf(3));
    expect(onToggle).toHaveBeenCalledWith(3);
    expect(document.querySelector('.animate-pop')).toBeNull();
  });

  it('opens the detail of the open seat under the strip', () => {
    mount(
      <OpponentStrip
        panels={PANELS}
        nameOf={nameOf}
        openSeat={1}
        onToggle={vi.fn()}
        isSpectating={false}
      />,
    );
    expect(document.querySelector('.animate-pop')?.textContent).toContain('Hugo');
  });
});
