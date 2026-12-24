// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { resetDraft } from '@site/lib/game-draft.store';
import { composeScreenPath } from '@site/lib/navigation.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { RAISED_BUTTON_CLASS_BY_TONE } from '@site/components/atoms/raised-button.variants';
import { CreateRulesScreen } from './CreateRulesScreen';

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

const translate = i18next.getFixedT(null, 'lobby');

function readSwitch(label: string): string | null | undefined {
  return [...document.querySelectorAll('[role=switch]')]
    .find((element) => element.getAttribute('aria-label') === label)
    ?.getAttribute('aria-checked');
}

function readStepperClasses(value: string): readonly string[] | undefined {
  return [...document.querySelectorAll('[aria-live]')]
    .find((shown) => shown.textContent === value)
    ?.className.split(' ');
}

// @FollowsBlueprint test-component-render
describe('CreateRulesScreen', () => {
  beforeEach(() => {
    resetDraft();
  });

  it('holds no scrolling area of its own, so a short phone scrolls the page alone', () => {
    mount(<CreateRulesScreen />);
    expect(document.querySelectorAll('[class*=overflow-y-auto]')).toHaveLength(0);
    expect(document.querySelector('[data-page-shell]')?.className.split(' ')).toContain(
      'min-h-full',
    );
  });

  it('turns an expansion and the friendly robber on', () => {
    mount(<CreateRulesScreen />);
    expect(readSwitch(translate('expansion.sea'))).toBe('false');
    press(translate('expansion.sea'));
    press(translate('rules.friendlyBlocker'));
    press(translate('rules.generatedMap'));
    expect(readSwitch(translate('expansion.sea'))).toBe('true');
    expect(readSwitch(translate('rules.friendlyBlocker'))).toBe('true');
    expect(readSwitch(translate('rules.generatedMap'))).toBe('true');
  });

  it('steps the point target and the turn timer within their bounds', () => {
    mount(<CreateRulesScreen />);
    press(translate('rules.morePoints'));
    expect(document.body.textContent).toContain('11');
    expect(getButton(translate('rules.shorter')).disabled).toBe(true);
    press(translate('rules.longer'));
    expect(document.body.textContent).toContain(translate('seconds', { count: 60 }));
  });

  it('writes the points in the font of the big numbers, and a turn with no limit as a word', () => {
    mount(<CreateRulesScreen />);
    expect(readStepperClasses('10')).toContain('font-display');
    expect(readStepperClasses(translate('rules.noTimer'))).toContain('text-lg');
    expect(readStepperClasses(translate('rules.noTimer'))).not.toContain('font-display');
    press(translate('rules.longer'));
    expect(readStepperClasses(translate('seconds', { count: 60 }))).toContain('font-display');
  });

  it('swaps the turn timer for the rush clock in rush mode', () => {
    mount(<CreateRulesScreen />);
    press(translate('mode.rush'));
    expect(document.body.textContent).toContain(translate('rules.rushClock'));
    press(translate('rules.longer'));
    expect(document.body.textContent).toContain(translate('seconds', { count: 35 }));
  });

  it('moves on to the seats', () => {
    mount(<CreateRulesScreen />);
    expect(getButton(translate('rules.next')).className).toContain(RAISED_BUTTON_CLASS_BY_TONE.go);
    press(translate('rules.next'));
    expect(window.location.pathname).toBe(composeScreenPath({ name: 'create-seats' }));
  });
});
