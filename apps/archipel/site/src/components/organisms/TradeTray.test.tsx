// @vitest-environment jsdom
import { RESOURCES } from '@domain/board/board.types';
import '@site/i18n/i18n.setup';
import type { HandCardState } from '@site/lib/game-hand.core';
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

function liftLabel(card: 'wood' | 'ore'): string {
  return translate('trade.liftCard', { card: translate(`resource.${card}`) });
}

const HAND: readonly HandCardState[] = RESOURCES.map((card) => ({
  card,
  count: card === 'ore' ? 0 : 2,
  lifted: card === 'wool' ? 2 : 0,
  rate: 4,
}));

const listRowNames = () =>
  [...document.querySelectorAll('[role=group] > span:first-child')].map((name) => name.textContent);

// @FollowsBlueprint test-component-render
describe('TradeTray', () => {
  it('shows every card on both lines while drafting: a press asks for one, takes one back or gives one', () => {
    const onCycleReceived = vi.fn();
    const onDropGiven = vi.fn();
    const onLiftGiven = vi.fn();
    mount(
      <TradeTray
        received={{ wood: 1 }}
        given={{ wool: 2 }}
        hand={HAND}
        onCycleReceived={onCycleReceived}
        onDropGiven={onDropGiven}
        onLiftGiven={onLiftGiven}
      />,
    );
    expect(document.querySelectorAll('[data-card]')).toHaveLength(RESOURCES.length * 2);
    expect(listRowNames()).toEqual([translate('trade.give'), translate('trade.receive')]);
    press(receiveLabel('ore'));
    expect(onCycleReceived).toHaveBeenCalledWith('ore');
    press(giveLabel('wool'));
    expect(onLiftGiven).not.toHaveBeenCalled();
    press(liftLabel('wood'));
    expect(onLiftGiven).toHaveBeenCalledWith('wood');
    expect(onDropGiven).toHaveBeenCalledExactlyOnceWith('wool');
  });

  it('gives no card the hand does not hold', () => {
    mount(<TradeTray received={{}} given={{ wool: 2 }} hand={HAND} onLiftGiven={vi.fn()} />);
    expect(getButton(liftLabel('ore')).disabled).toBe(true);
    expect(getButton(liftLabel('wood')).disabled).toBe(false);
    expect(getButton(giveLabel('wool')).disabled).toBe(true);
  });

  it('shows only the cards of an offer from another seat, which nobody can change', () => {
    mount(<TradeTray received={{ wood: 1 }} given={{ wool: 2 }} />);
    expect(document.querySelectorAll('[data-card]')).toHaveLength(2);
    expect(findLabelled(receiveLabel('ore'))).toBeNull();
    expect(getButton(receiveLabel('wood')).disabled).toBe(true);
    expect(getButton(giveLabel('wool')).disabled).toBe(true);
  });
});
