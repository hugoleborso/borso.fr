import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DevelopmentCardSheet } from './DevelopmentCardSheet';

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

const CARDS = [
  { kind: 'knight', count: 1, plays: [{ kind: 'knight' }] },
  { kind: 'road-building', count: 0, plays: [] },
  {
    kind: 'year-of-plenty',
    count: 1,
    plays: [
      { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
      { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
    ],
  },
] as const;

// @FollowsBlueprint test-component-render
describe('DevelopmentCardSheet', () => {
  it('plays a held card once it is chosen and leaves an unheld one disabled', () => {
    const onPlay = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={onPlay} onDismiss={vi.fn()} />);
    expect(getButton(translate('development.road-building')).disabled).toBe(true);
    expect(getButton(translate('development.play')).disabled).toBe(true);
    press(translate('development.knight'));
    press(translate('development.play'));
    expect(onPlay).toHaveBeenCalledWith({ kind: 'knight' });
  });

  it('asks for two resources before playing the year of plenty', () => {
    const onPlay = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={onPlay} onDismiss={vi.fn()} />);
    press(translate('development.year-of-plenty'));
    press(translate('resource.ore'));
    expect(getButton(translate('development.play')).disabled).toBe(true);
    press(translate('resource.ore'));
    press(translate('development.play'));
    expect(onPlay).toHaveBeenCalledWith({ kind: 'year-of-plenty', resources: ['ore', 'ore'] });
  });

  it('closes on cancel', () => {
    const onDismiss = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={vi.fn()} onDismiss={onDismiss} />);
    press(translate('cancel'));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
