// @vitest-environment jsdom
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

function getLiveRegion(): Element {
  const found = document.querySelector('[role=dialog] [role=status]');
  if (found === null) throw new Error('no live region');
  return found;
}

function listParts(): readonly string[] {
  return [...(document.querySelector('[role=dialog]')?.children ?? [])].map(
    (part) => part.className,
  );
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
  { kind: 'knight', count: 1, plays: [{ kind: 'knight' }], refusal: null },
  { kind: 'road-building', count: 0, plays: [], refusal: 'none-held' },
  { kind: 'monopoly', count: 1, plays: [], refusal: 'bought-this-turn' },
  {
    kind: 'year-of-plenty',
    count: 1,
    plays: [
      { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
      { kind: 'year-of-plenty', resources: ['ore', 'ore'] },
    ],
    refusal: null,
  },
] as const;

// @FollowsBlueprint test-component-render
describe('DevelopmentCardSheet', () => {
  it('plays a held card once it is chosen', () => {
    const onPlay = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={onPlay} onDismiss={vi.fn()} />);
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

  it('explains a tapped card in its live region, which is there before the first tap', () => {
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={vi.fn()} onDismiss={vi.fn()} />);
    const region = getLiveRegion();
    expect(region.textContent).toBe('');
    press(translate('development.knight'));
    expect(getLiveRegion()).toBe(region);
    expect(region.textContent).toBe(
      `${translate('development.knight')}${translate('development.help.knight')}`,
    );
    press(translate('development.year-of-plenty'));
    expect(region.textContent).toBe(
      `${translate('development.year-of-plenty')}${translate('development.help.year-of-plenty')}`,
    );
  });

  it.each([
    ['road-building', 'none-held'],
    ['monopoly', 'bought-this-turn'],
  ] as const)('explains %s without playing it, and says why it is refused', (kind, refusal) => {
    const onPlay = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={onPlay} onDismiss={vi.fn()} />);
    expect(getButton(translate(`development.${kind}`)).disabled).toBe(false);
    press(translate(`development.${kind}`));
    expect(getLiveRegion().textContent).toBe(
      [
        translate(`development.${kind}`),
        translate(`development.help.${kind}`),
        translate(`cardRefusal.${refusal}`),
      ].join(''),
    );
    expect(getButton(translate('development.play')).disabled).toBe(true);
    press(translate('development.play'));
    expect(onPlay).not.toHaveBeenCalled();
    expect(document.querySelector('[data-card]')).toBeNull();
  });

  it('keeps every other part of the sheet in place when another card is picked', () => {
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={vi.fn()} onDismiss={vi.fn()} />);
    const atRest = listParts();
    for (const { kind } of CARDS) {
      press(translate(`development.${kind}`));
      expect(listParts()).toStrictEqual(atRest);
    }
  });

  it('closes on cancel', () => {
    const onDismiss = vi.fn();
    mount(<DevelopmentCardSheet cards={CARDS} onPlay={vi.fn()} onDismiss={onDismiss} />);
    press(translate('cancel'));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
