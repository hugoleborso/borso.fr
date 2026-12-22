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

  it('sends the steal from the tapped victim', () => {
    const onSend = mountSheets(
      makeFixtureView({ pending: [{ kind: 'steal', seat: 0, victims: [1] }] }),
    );
    press(
      translate('steal.from', {
        name: 'Hugo',
        cards: translate('panel.cards', { count: PANELS[1]?.handCount }),
      }),
    );
    expect(onSend).toHaveBeenCalledWith({ type: 'steal', victim: 1 });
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
});
