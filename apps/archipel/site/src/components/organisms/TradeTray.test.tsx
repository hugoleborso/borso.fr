// @vitest-environment jsdom
import { RESOURCES } from '@domain/board/board.types';
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TradeTray } from './TradeTray';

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

function receiveLabel(card: 'wood' | 'ore'): string {
  return translate('trade.receiveCard', { card: translate(`resource.${card}`) });
}

function giveLabel(card: 'wool'): string {
  return translate('trade.giveCard', { card: translate(`resource.${card}`) });
}

// @FollowsBlueprint test-component-render
describe('TradeTray', () => {
  it('shows every card to ask for while drafting and cycles the tapped one', () => {
    const onCycleReceived = vi.fn();
    const onDropGiven = vi.fn();
    mount(
      <TradeTray
        received={{ wood: 1 }}
        given={{ wool: 2 }}
        onCycleReceived={onCycleReceived}
        onDropGiven={onDropGiven}
        offered={RESOURCES}
      />,
    );
    expect(findLabelled(receiveLabel('ore'))).not.toBeNull();
    press(receiveLabel('ore'));
    expect(onCycleReceived).toHaveBeenCalledWith('ore');
    press(giveLabel('wool'));
    expect(onDropGiven).toHaveBeenCalledWith('wool');
    expect(document.querySelector('[data-testid="drop-slot"]')).not.toBeNull();
  });

  it('shows only the asked cards of a sent offer, which nobody can change', () => {
    mount(<TradeTray received={{ wood: 1 }} given={{ wool: 2 }} />);
    expect(findLabelled(receiveLabel('ore'))).toBeNull();
    expect(getButton(receiveLabel('wood')).disabled).toBe(true);
    expect(document.querySelector('[data-testid="drop-slot"]')).toBeNull();
  });
});
