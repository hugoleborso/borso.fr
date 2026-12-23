// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DiscardSheet } from './DiscardSheet';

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

// @FollowsBlueprint test-component-render
describe('DiscardSheet', () => {
  it('discards only once the required count is picked', () => {
    const onDiscard = vi.fn();
    mount(<DiscardSheet hand={{ wood: 3, ore: 5 }} required={4} onDiscard={onDiscard} />);
    expect(getButton(translate('discard.submit')).disabled).toBe(true);
    press(translate('resource.ore'));
    press(translate('resource.ore'));
    press(translate('resource.ore'));
    press(translate('resource.wood'));
    expect(document.body.textContent).toContain('4/4');
    press(translate('discard.submit'));
    expect(onDiscard).toHaveBeenCalledWith({ ore: 3, wood: 1 });
  });

  it('takes a picked card back, picks for the player and starts over', () => {
    mount(<DiscardSheet hand={{ wood: 3, ore: 5 }} required={4} onDiscard={vi.fn()} />);
    press(translate('resource.ore'));
    press(translate('discard.takeBack', { card: translate('resource.ore') }));
    expect(document.body.textContent).toContain('0/4');
    press(translate('discard.autoPick'));
    expect(getButton(translate('discard.submit')).disabled).toBe(false);
    press(translate('discard.reset'));
    expect(getButton(translate('discard.submit')).disabled).toBe(true);
  });
});
