// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HandRow } from './HandRow';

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

// @FollowsBlueprint test-component-render
describe('HandRow', () => {
  it('lifts the tapped card and dims a card whose last copy is lifted', () => {
    const onCardTap = vi.fn();
    mount(
      <HandRow
        isLit={false}
        cards={[
          { card: 'wood', count: 2, lifted: 0, rate: 4 },
          { card: 'wheat', count: 1, lifted: 1, rate: null },
        ]}
        stack={{ kind: 'development', count: 3 }}
        onCardTap={onCardTap}
        onOpenStack={vi.fn()}
      />,
    );
    press(translate('hand.card', { card: translate('resource.wood'), count: 2 }));
    expect(onCardTap).toHaveBeenCalledWith('wood');
    expect(
      findLabelled(translate('hand.card', { card: translate('resource.wheat'), count: 0 })),
    ).not.toBeNull();
  });

  it('opens the development cards from the stack, which shows how many are held', () => {
    const onOpenDevelopment = vi.fn();
    mount(
      <HandRow
        isLit={false}
        cards={[]}
        stack={{ kind: 'development', count: 3 }}
        onCardTap={vi.fn()}
        onOpenStack={onOpenDevelopment}
      />,
    );
    press(translate('development.title'));
    expect(onOpenDevelopment).toHaveBeenCalledOnce();
    expect(document.querySelector('[data-testid=development-stack]')?.textContent).toContain('3');
  });

  it('shows the commodities and the progress stack with the city expansion', () => {
    const onOpenStack = vi.fn();
    mount(
      <HandRow
        isLit={false}
        cards={[{ card: 'coin', count: 2, lifted: 0, rate: null }]}
        stack={{ kind: 'progress', count: 1 }}
        onCardTap={vi.fn()}
        onOpenStack={onOpenStack}
      />,
    );
    expect(
      findLabelled(translate('hand.card', { card: translate('commodity.coin'), count: 2 })),
    ).not.toBeNull();
    press(translate('progress.title'));
    expect(onOpenStack).toHaveBeenCalledOnce();
  });
  it('closes the pile of progress cards while it is empty', () => {
    mount(
      <HandRow
        isLit={false}
        cards={[]}
        stack={{ kind: 'progress', count: 0 }}
        onCardTap={vi.fn()}
        onOpenStack={vi.fn()}
      />,
    );
    expect(getButton(translate('progress.title')).disabled).toBe(true);
  });
});
