import '@site/i18n/i18n.setup';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { projectPanels } from '@site/lib/game-screen.core';
import type { LogEntry } from '@site/lib/log-entries.core';
import { paintPlayerColour } from '@site/styles/player-colours.utils';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GameSheets } from './GameSheets';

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
const PANELS = projectPanels(makeFixtureCache());
const LINE: LogEntry = {
  key: 'roll',
  seat: 1,
  parts: [],
  sentence: 'roll',
  refusal: null,
  filter: 'dice',
};

function sheetProps(
  change: Partial<ComponentProps<typeof GameSheets>>,
): ComponentProps<typeof GameSheets> {
  return {
    sheet: null,
    revision: 1,
    hand: { wood: 4, ore: 4 },
    discardCount: null,
    stealVictims: null,
    developmentCards: [],
    logLines: [LINE],
    ownPanel: PANELS[0] ?? null,
    ownPaint: paintPlayerColour('red'),
    shouldOfferResume: false,
    isResuming: false,
    nameOf: () => 'Hugo',
    seatOf: () => ({ name: 'Hugo', colour: 'blue' }),
    sentenceOf: () => 'rolled',
    logTitle: 'Journal',
    onOpen: vi.fn(),
    onDiscard: vi.fn(),
    onSteal: vi.fn(),
    onPlayDevelopment: vi.fn(),
    onReact: vi.fn(),
    onGoHome: vi.fn(),
    onResume: vi.fn(),
    onDismissResume: vi.fn(),
    ...change,
  };
}

function countDialogs(): number {
  return document.querySelectorAll('[role=dialog]').length;
}

// @FollowsBlueprint test-component-render
describe('GameSheets', () => {
  it('opens nothing at rest', () => {
    mount(<GameSheets {...sheetProps({})} />);
    expect(countDialogs()).toBe(0);
  });

  it('leads from the menu to the log or home', () => {
    const props = sheetProps({ sheet: 'menu' });
    mount(<GameSheets {...props} />);
    press('Journal');
    press(translate('menu.home'));
    expect(props.onOpen).toHaveBeenCalledWith('log');
    expect(props.onGoHome).toHaveBeenCalledOnce();
  });

  it('sends the tapped reaction', () => {
    const props = sheetProps({ sheet: 'reactions' });
    mount(<GameSheets {...props} />);
    press(translate('reaction.cheer'));
    expect(props.onReact).toHaveBeenCalledWith('cheer');
  });

  it('shows the own seat, the log and the development cards on request', () => {
    mount(<GameSheets {...sheetProps({ sheet: 'own-seat' })} />);
    expect(findLabelled(translate('panel.ownTitle'))).not.toBeNull();
    mount(<GameSheets {...sheetProps({ sheet: 'log' })} />);
    expect(document.body.textContent).toContain('rolled');
    mount(<GameSheets {...sheetProps({ sheet: 'development' })} />);
    expect(findLabelled(translate('development.title'))).not.toBeNull();
  });

  it('forces the discard and the steal when the rules ask for them', () => {
    const props = sheetProps({ discardCount: 4, stealVictims: PANELS.slice(1, 2) });
    mount(<GameSheets {...props} />);
    expect(findLabelled(translate('discard.title'))).not.toBeNull();
    press(translate('steal.from', { name: 'Hugo', cards: PANELS[1]?.handCount }));
    expect(props.onSteal).toHaveBeenCalledWith(1);
  });

  it('offers to take the seat back from the robot with the recent lines', () => {
    const props = sheetProps({ shouldOfferResume: true });
    mount(<GameSheets {...props} />);
    expect(document.body.textContent).toContain('rolled');
    press(translate('resume.button'));
    expect(props.onResume).toHaveBeenCalledOnce();
  });
});
