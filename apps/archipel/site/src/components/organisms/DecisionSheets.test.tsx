// @vitest-environment jsdom
import type { HandCardCounts } from '@domain/board/board.types';
import type { ProgressCardKind } from '@domain/cities/cities.types';
import type { SeatView } from '@domain/views/seat-view.types';
import '@site/i18n/i18n.setup';
import { makeFixtureCache, makeFixtureView } from '@site/lib/game-cache.test-utils';
import { projectPanels } from '@site/lib/game-screen.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DecisionSheets } from './DecisionSheets';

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

function press(label: string): void {
  const found = [...document.querySelectorAll<HTMLButtonElement>('button')].findLast(
    (button) => button.getAttribute('aria-label') === label || button.textContent === label,
  );
  if (found === undefined) throw new Error(`no button "${label}"`);
  act(() => {
    found.click();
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
const translateSea = i18next.getFixedT(null, 'sea');
const translateCities = i18next.getFixedT(null, 'cities');
const PANELS = projectPanels(makeFixtureCache());

function mountSheets(view: SeatView, onSend = vi.fn()): typeof onSend {
  mount(<DecisionSheets view={view} panels={PANELS} nameOf={() => 'Hugo'} onSend={onSend} />);
  return onSend;
}

const OWN_DELAY = { kind: 'turn-timer', seat: 0, at: '2026-12-22T10:00:30.000Z' } as const;
const NEXT_DELAY = { ...OWN_DELAY, at: '2026-12-22T10:01:00.000Z' } as const;

function owing(revision: number, change: Partial<SeatView>, hand: HandCardCounts = {}): SeatView {
  const base = makeFixtureView();
  const ownHand = base.ownHand === null ? null : { ...base.ownHand, hand };
  return { ...base, revision, turn: null, ownHand, deadlines: [OWN_DELAY], ...change };
}

function makeDebt(count: number): SeatView['pending'] {
  return [{ kind: 'discard', seat: 0, count, cause: 'sabotage' }];
}

function isPressed(label: string): boolean {
  return findLabelled(label)?.getAttribute('aria-pressed') === 'true';
}

function offerDiscards(revision: number, cards: readonly ProgressCardKind[]): SeatView {
  return owing(revision, {
    pending: [{ kind: 'discard-progress-card', seat: 0 }],
    legalActions: cards.map((card) => ({ type: 'discard-progress-card', card })),
  });
}

function offerGold(revision: number): SeatView {
  return owing(revision, {
    pending: [{ kind: 'choose-gold', seat: 0, count: 2 }],
    legalActions: [{ type: 'choose-gold', resources: { ore: 1, wood: 1 } }],
  });
}

function readPicked(): string | undefined {
  return [...document.querySelectorAll('[role=dialog] span')]
    .map((label) => label.textContent)
    .find((text) => /^\d+\/\d+$/u.test(text));
}

// @FollowsBlueprint test-component-render
describe('DecisionSheets', () => {
  it('opens nothing without an own decision', () => {
    mountSheets(makeFixtureView({ pending: [], legalActions: [] }));
    expect(document.querySelectorAll('[role=dialog]')).toHaveLength(0);
  });

  it('forces the discard when the rules ask for it', () => {
    mountSheets(
      makeFixtureView({ pending: [{ kind: 'discard', seat: 0, count: 4, cause: 'seven' }] }),
    );
    expect(findLabelled(translate('discard.title'))).not.toBeNull();
  });

  it('asks nobody, and sends nothing, when a single seat can be robbed', () => {
    const onSend = mountSheets(
      makeFixtureView({ pending: [{ kind: 'steal', seat: 0, victims: [1] }] }),
    );
    expect(document.querySelector('[role=dialog]')).toBeNull();
    expect(onSend).not.toHaveBeenCalled();
  });

  it('sends the steal from the tapped victim', () => {
    const onSend = mountSheets(
      makeFixtureView({ pending: [{ kind: 'steal', seat: 0, victims: [1, 2] }] }),
    );
    press(
      translate('steal.from', {
        name: 'Hugo',
        cards: translate('panel.cards', { count: PANELS[1]?.handCount }),
      }),
    );
    expect(onSend).toHaveBeenCalledWith({ type: 'steal', victim: 2 });
  });

  it('asks for the gold field resources and sends the matching choice', () => {
    const onSend = mountSheets(
      makeFixtureView({ legalActions: [{ type: 'choose-gold', resources: { ore: 1 } }] }),
    );
    expect(findLabelled(translateSea('gold.title'))).not.toBeNull();
    press(translate('resource.ore'));
    press(translate('confirm'));
    expect(onSend).toHaveBeenCalledWith({ type: 'choose-gold', resources: { ore: 1 } });
  });

  it('asks for the aqueduct resource under its own title', () => {
    mountSheets(
      makeFixtureView({ legalActions: [{ type: 'choose-aqueduct-resource', resource: 'wool' }] }),
    );
    expect(findLabelled(translateCities('aqueduct.title'))).not.toBeNull();
  });

  it('asks a progress card answer and sends the chosen face', () => {
    const onSend = mountSheets(
      makeFixtureView({
        legalActions: [
          { type: 'give-commodity', commodity: 'coin' },
          { type: 'give-commodity', commodity: 'paper' },
        ],
      }),
    );
    expect(findLabelled(translateCities('decision.give-commodity'))).not.toBeNull();
    press(translateCities('commodity.paper'));
    press(translate('confirm'));
    expect(onSend).toHaveBeenCalledWith({ type: 'give-commodity', commodity: 'paper' });
  });

  it.each(['take-progress-card', 'discard-progress-card'] as const)(
    'explains the progress card tapped before the player confirms, for %s',
    (type) => {
      const onSend = mountSheets(
        makeFixtureView({
          legalActions: [
            { type, card: 'spy' },
            { type, card: 'sabotage' },
          ],
        }),
      );
      const region = document.querySelector('[role=dialog] [role=status]');
      expect(region?.textContent).toBe('');
      press(translateCities('progress.sabotage'));
      expect(region?.textContent).toBe(
        `${translateCities('progress.sabotage')}${translateCities('progress.help.sabotage')}`,
      );
      expect(onSend).not.toHaveBeenCalled();
      press(translate('confirm'));
      expect(onSend).toHaveBeenCalledWith({ type, card: 'sabotage' });
    },
  );

  it('explains neither a commodity nor a progress deck, which are no cards of these families', () => {
    mountSheets(makeFixtureView({ legalActions: [{ type: 'give-commodity', commodity: 'coin' }] }));
    expect(document.querySelector('[role=dialog] [role=status]')).toBeNull();
    mountSheets(
      makeFixtureView({ legalActions: [{ type: 'choose-progress-reward', track: 'trade' }] }),
    );
    expect(document.querySelector('[role=dialog] [role=status]')).toBeNull();
  });

  it('asks for the cards a progress card makes a seat give, and sends the picked cards', () => {
    const base = makeFixtureView();
    const onSend = mountSheets(
      makeFixtureView({
        pending: [{ kind: 'give-cards', seat: 0, to: 1, count: 1 }],
        ownHand: base.ownHand === null ? null : { ...base.ownHand, hand: { ore: 2 } },
      }),
    );
    expect(findLabelled(translateCities('decision.give-cards'))).not.toBeNull();
    press(translate('discard.autoPick'));
    press(translateCities('decision.give-cards'));
    expect(onSend).toHaveBeenCalledWith({ type: 'give-cards', cards: { ore: 1 } });
  });

  it('keeps the picked cards while other seats play and the same decision stays open', () => {
    mountSheets(owing(4, { pending: makeDebt(4) }, { ore: 8 }));
    press(translate('discard.autoPick'));
    expect(readPicked()).toBe('4/4');
    mountSheets(owing(5, { pending: makeDebt(4) }, { ore: 8 }));
    expect(readPicked()).toBe('4/4');
  });

  it('starts the next decision of the same kind with nothing picked', () => {
    mountSheets(owing(4, { pending: makeDebt(4) }, { ore: 8 }));
    press(translate('discard.autoPick'));
    mountSheets(owing(5, { pending: makeDebt(4), deadlines: [NEXT_DELAY] }, { ore: 8 }));
    expect(readPicked()).toBe('0/4');
  });

  it('drops a picked card the player no longer holds, and sends only held cards', () => {
    const onSend = mountSheets(owing(4, { pending: makeDebt(4) }, { wood: 2, ore: 2 }));
    press(translate('discard.autoPick'));
    expect(readPicked()).toBe('4/4');
    mountSheets(owing(5, { pending: makeDebt(4) }, { wood: 3, ore: 1 }), onSend);
    expect(readPicked()).toBe('3/4');
    mountSheets(owing(6, { pending: makeDebt(2) }, { wood: 1, ore: 1 }), onSend);
    expect(readPicked()).toBe('2/2');
    press(translate('discard.submit'));
    expect(onSend).toHaveBeenCalledWith({ type: 'discard', cards: { wood: 1, ore: 1 } });
  });

  it('keeps the picked progress card while other seats play, until it is no longer offered', () => {
    const sabotage = translateCities('progress.sabotage');
    mountSheets(offerDiscards(4, ['spy', 'sabotage']));
    press(sabotage);
    mountSheets(offerDiscards(5, ['spy', 'sabotage']));
    expect(isPressed(sabotage)).toBe(true);
    const onSend = mountSheets(offerDiscards(6, ['spy']));
    expect(document.querySelector('[role=dialog] [role=status]')?.textContent).toBe('');
    press(translate('confirm'));
    expect(onSend).not.toHaveBeenCalled();
  });

  it('keeps the picked gold field resources while other seats play', () => {
    mountSheets(offerGold(4));
    press(translate('resource.ore'));
    mountSheets(offerGold(5));
    expect(readPicked()).toBe('1/2');
  });
});
