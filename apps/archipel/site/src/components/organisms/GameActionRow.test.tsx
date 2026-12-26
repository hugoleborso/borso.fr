// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameActionRow } from './GameActionRow';
import type { LogButtonProps } from './LogButton';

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

const LOG: LogButtonProps = {
  shape: 'round',
  latest: null,
  shakeKey: 0,
  seatOf: () => null,
  sentenceOf: () => 'line',
  onOpenLog: vi.fn(),
};

const VOTE = { type: 'vote-done' } as const;
const TALLY = { votes: 1, voters: 3 };

function rowProps(
  change: Partial<ComponentProps<typeof GameActionRow>>,
): ComponentProps<typeof GameActionRow> {
  return {
    mode: 'build',
    corner: { kind: 'wait' },
    log: LOG,
    build: { button: 'worded', isInOwnSeat: false, isPanelOpen: false },
    chosenBuild: null,
    setupStep: 0,
    ownColour: 'red',
    canSend: true,
    canTradeWithBank: false,
    bankRate: null,
    onToggleBuild: vi.fn(),
    onCorner: vi.fn(),
    onCancelDraft: vi.fn(),
    onSendCounter: vi.fn(),
    onTradeWithBank: vi.fn(),
    onSendOffer: vi.fn(),
    ...change,
  };
}

const findMain = () => document.querySelector<HTMLButtonElement>('[data-testid=main-action]');

// @FollowsBlueprint test-component-render
describe('GameActionRow', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

  it.each([
    { corner: { kind: 'roll', action: { type: 'roll' } }, label: 'Lancer' },
    { corner: { kind: 'end-turn', action: { type: 'end-turn' } }, label: 'Finir le tour' },
    {
      corner: { kind: 'pass-build-window', action: { type: 'pass-build-window' } },
      label: 'Passer',
    },
    { corner: { kind: 'vote-done', action: VOTE, tally: TALLY }, label: 'Fini1/3' },
  ] as const)('writes « $label » on the one yellow button, which plays it', ({ corner, label }) => {
    const props = rowProps({ corner });
    mount(<GameActionRow {...props} />);
    expect(document.querySelectorAll('.face-main')).toHaveLength(1);
    expect(findMain()?.textContent).toBe(label);
    act(() => findMain()?.click());
    expect(props.onCorner).toHaveBeenCalledOnce();
  });

  it.each([
    { corner: { kind: 'voted', tally: TALLY }, label: 'Fini1/3' },
    { corner: { kind: 'paused' }, label: 'En pause' },
    { corner: { kind: 'place-road' }, label: 'Route' },
  ] as const)('turns « $label » off, because it only says what is awaited', ({ corner, label }) => {
    mount(<GameActionRow {...rowProps({ corner })} />);
    expect(findMain()?.textContent).toBe(label);
    expect(findMain()?.disabled).toBe(true);
  });

  it('draws no yellow button while waiting on someone else', () => {
    mount(<GameActionRow {...rowProps({})} />);
    expect(findMain()).toBeNull();
    expect(findLabelled(translate('logStrip'))).not.toBeNull();
  });

  it('leaves the room of its label and of the bank to the sentence of a refusal', () => {
    const log = { ...LOG, shape: 'refusal' } as const;
    const corner = { kind: 'vote-done', action: VOTE, tally: TALLY } as const;
    mount(<GameActionRow {...rowProps({ corner, log })} />);
    expect(findMain()?.querySelector('.sr-only')?.textContent).toBe(translate('corner.vote-done'));
    expect(document.querySelector('[data-testid=action-tally]')?.textContent).toBe('1/3');
    mount(<GameActionRow {...rowProps({ mode: 'draft', log })} />);
    expect(findLabelled(translate('trade.bank'))).toBeNull();
    expect(findLabelled(translate('trade.send'))).not.toBeNull();
  });

  it('draws no log button on a wide table, where the log is always open', () => {
    for (const mode of ['build', 'draft'] as const) {
      mount(<GameActionRow {...rowProps({ mode, log: null })} />);
      expect(findLabelled(translate('logStrip'))).toBeNull();
    }
  });

  it('opens the pieces from « Construire », first in the row', () => {
    const props = rowProps({ corner: { kind: 'end-turn', action: { type: 'end-turn' } } });
    mount(<GameActionRow {...props} />);
    const names = [...document.querySelectorAll('button')].map(
      (button) => button.ariaLabel ?? button.textContent,
    );
    expect(names).toEqual([
      translate('build.title'),
      translate('logStrip'),
      translate('corner.end-turn'),
    ]);
    press(translate('build.title'));
    expect(props.onToggleBuild).toHaveBeenCalledOnce();
  });

  it('draws no « Construire » where the row has no room for it, nor in a draft', () => {
    const closed = { button: null, isInOwnSeat: true, isPanelOpen: false } as const;
    mount(<GameActionRow {...rowProps({ build: closed })} />);
    expect(document.querySelector('[data-testid=build-button]')).toBeNull();
    mount(<GameActionRow {...rowProps({ mode: 'draft' })} />);
    expect(document.querySelector('[data-testid=build-button]')).toBeNull();
  });

  it('offers the trade moves a draft allows', () => {
    const props = rowProps({ mode: 'draft' });
    mount(<GameActionRow {...props} />);
    expect(getButton(translate('trade.bank')).disabled).toBe(true);
    press(translate('trade.send'));
    press(translate('cancel'));
    expect(props.onSendOffer).toHaveBeenCalledOnce();
    expect(props.onCancelDraft).toHaveBeenCalledOnce();
  });

  it('shows on the trade button the rate a draft reached at a port or the bank', () => {
    const props = rowProps({ mode: 'draft', canTradeWithBank: true, bankRate: 2 });
    mount(<GameActionRow {...props} />);
    expect(document.querySelector('[data-testid=bank-rate]')?.textContent).toBe('2:1');
    press(translate('trade.bankAtRate', { rate: 2 }));
    expect(props.onTradeWithBank).toHaveBeenCalledOnce();
    mount(<GameActionRow {...rowProps({ mode: 'draft' })} />);
    expect(document.querySelector('[data-testid=bank-rate]')).toBeNull();
  });

  it('sends a counter-offer, with no bank beside it', () => {
    const props = rowProps({ mode: 'counter' });
    mount(<GameActionRow {...props} />);
    expect(findLabelled(translate('trade.bank'))).toBeNull();
    press(translate('trade.counter'));
    expect(props.onSendCounter).toHaveBeenCalledOnce();
  });

  it('sends a counter-offer only once it is complete', () => {
    mount(<GameActionRow {...rowProps({ mode: 'counter', canSend: false })} />);
    expect(getButton(translate('trade.counter')).disabled).toBe(true);
  });

  it('shows the setup steps during the opening placement', () => {
    mount(<GameActionRow {...rowProps({ mode: 'setup', setupStep: 1 })} />);
    expect(findLabelled(translate('setup.label'))?.children).toHaveLength(4);
  });

  it.each(['draft', 'counter'] as const)(
    'cancels the %s a lifted card opened on Escape, as « Annuler » does',
    (mode) => {
      const onCancelDraft = vi.fn();
      mount(<GameActionRow {...rowProps({ mode, onCancelDraft })} />);
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      });
      expect(onCancelDraft).toHaveBeenCalledOnce();
      act(() => {
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      });
      expect(onCancelDraft).toHaveBeenCalledOnce();
    },
  );

  it('leaves the offer to a layer that took the Escape first, and cancels nothing outside a draft', () => {
    const onCancelDraft = vi.fn();
    mount(<GameActionRow {...rowProps({ mode: 'draft', onCancelDraft })} />);
    const taken = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    taken.preventDefault();
    act(() => {
      document.dispatchEvent(taken);
    });
    mount(<GameActionRow {...rowProps({ mode: 'build', onCancelDraft })} />);
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(onCancelDraft).not.toHaveBeenCalled();
  });
});
