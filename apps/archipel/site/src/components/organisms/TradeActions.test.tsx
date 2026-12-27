// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TradeActions } from './TradeActions';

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

function actionProps(
  change: Partial<ComponentProps<typeof TradeActions>>,
): ComponentProps<typeof TradeActions> {
  return {
    isCounter: false,
    canSend: true,
    canTradeWithBank: true,
    bankRate: null,
    onCancel: vi.fn(),
    onSend: vi.fn(),
    onTradeWithBank: vi.fn(),
    ...change,
  };
}

function pressEscape(event: KeyboardEvent): void {
  act(() => {
    document.dispatchEvent(event);
  });
}

const makeKey = (key: string) =>
  new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });

// @FollowsBlueprint test-component-render
describe('TradeActions', () => {
  it('closes the draft, takes it to the bank at the rate it writes, or offers it, in that order', () => {
    const props = actionProps({ bankRate: 2 });
    mount(<TradeActions {...props} />);
    const names = [...document.querySelectorAll('button')].map(
      (button) => button.ariaLabel ?? button.textContent,
    );
    const bank = translate('trade.bankAtRate', { rate: 2 });
    expect(names).toEqual([translate('cancel'), bank, translate('trade.send')]);
    expect(document.querySelector('[data-testid=bank-rate]')?.textContent).toBe('2:1');
    press(translate('cancel'));
    expect(props.onCancel).toHaveBeenCalledOnce();
    press(bank);
    expect(props.onTradeWithBank).toHaveBeenCalledOnce();
    press(translate('trade.send'));
    expect(props.onSend).toHaveBeenCalledOnce();
  });

  it('turns off what the draft cannot do yet, and writes no rate where there is none', () => {
    mount(<TradeActions {...actionProps({ canSend: false, canTradeWithBank: false })} />);
    expect(getButton(translate('trade.bank')).disabled).toBe(true);
    expect(getButton(translate('trade.send')).disabled).toBe(true);
    expect(getButton(translate('cancel')).disabled).toBe(false);
    expect(document.querySelector('[data-testid=bank-rate]')).toBeNull();
  });

  it('sends a counter-offer, with no bank beside it', () => {
    mount(<TradeActions {...actionProps({ isCounter: true })} />);
    expect(findLabelled(translate('trade.bank'))).toBeNull();
    expect(getButton(translate('trade.counter')).disabled).toBe(false);
  });

  it('closes the draft on Escape alone, and leaves it to a layer that took the key first', () => {
    const props = actionProps({});
    mount(<TradeActions {...props} />);
    pressEscape(makeKey('Enter'));
    const taken = makeKey('Escape');
    taken.preventDefault();
    pressEscape(taken);
    expect(props.onCancel).not.toHaveBeenCalled();
    pressEscape(makeKey('Escape'));
    expect(props.onCancel).toHaveBeenCalledOnce();
  });
});
