// @vitest-environment jsdom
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
    bank: null,
    canOpenBuild: false,
    sheet: null,
    developmentCards: [],
    progressCards: [],
    logLines: [LINE],
    reactions: [],
    awayLines: [LINE],
    ownPanel: PANELS[0] ?? null,
    ownPaint: paintPlayerColour('red'),
    shouldOfferResume: false,
    timeAway: null,
    isResuming: false,
    nameOf: () => 'Hugo',
    seatOf: () => ({ name: 'Hugo', colour: 'blue', isBot: false }),
    sentenceOf: () => 'rolled',
    logTitle: 'Journal',
    onOpen: vi.fn(),
    onPlayDevelopment: vi.fn(),
    onPlayProgress: vi.fn(),
    onAimProgress: vi.fn(),
    onReact: vi.fn(),
    onGoHome: vi.fn(),
    onResume: vi.fn(),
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

  it('writes the whole name of a player on a line of the log', () => {
    const name = 'Marie-Charlotte Beaumont';
    mount(
      <GameSheets
        {...sheetProps({ sheet: 'log', seatOf: () => ({ name, colour: 'blue', isBot: false }) })}
      />,
    );
    expect(document.querySelector('[role=dialog] li')?.textContent).toContain(name);
  });

  it('lets the gains and the reason of a refusal go under a whole name', () => {
    const name = 'Maximilien Vandenberghen';
    const gain: LogEntry = {
      ...LINE,
      parts: [
        {
          kind: 'gain',
          seat: 1,
          cards: (['wood', 'ore', 'wheat', 'brick'] as const).map((card) => ({ card, count: 1 })),
        },
      ],
    };
    const refused: LogEntry = { ...LINE, key: 'refused', refusal: 'not-your-turn' };
    mount(
      <GameSheets
        {...sheetProps({
          sheet: 'log',
          logLines: [gain, refused],
          seatOf: () => ({ name, colour: 'blue', isBot: false }),
        })}
      />,
    );
    const drawnGain = document.querySelector('[role=dialog] [data-testid="log-gain"]');
    expect(drawnGain?.textContent).toBe(`${name}1111`);
    expect(drawnGain?.className).toContain('flex-wrap');
    expect(drawnGain?.className).not.toContain('whitespace-nowrap');
    expect(document.querySelector('[role=dialog] .text-no')?.parentElement?.className).toContain(
      'min-w-1/2',
    );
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

  it('opens the pieces from the own seat, only when the row below the board has no button for it', () => {
    const props = sheetProps({ sheet: 'own-seat', canOpenBuild: true });
    mount(<GameSheets {...props} />);
    press(translate('build.title'));
    expect(props.onOpen).toHaveBeenCalledWith('build');
    mount(<GameSheets {...sheetProps({ sheet: 'own-seat' })} />);
    expect(document.body.textContent).not.toContain(translate('build.title'));
  });

  it('shows the progress cards on request', () => {
    mount(<GameSheets {...sheetProps({ sheet: 'progress' })} />);
    expect(countDialogs()).toBe(1);
  });

  it('offers to take the seat back from the robot with the recent lines and the time away', () => {
    const props = sheetProps({ shouldOfferResume: true, timeAway: '3:40' });
    mount(<GameSheets {...props} />);
    expect(document.body.textContent).toContain('rolled');
    expect(document.body.textContent).toContain('3:40');
    press(translate('resume.button'));
    expect(props.onResume).toHaveBeenCalledOnce();
  });

  it('keeps the return sheet open until the seat is taken back: no closing layer, and Escape leaves it', () => {
    mount(<GameSheets {...sheetProps({ shouldOfferResume: true })} />);
    const closeName = i18next.t('sheet.close', { ns: 'common' });
    expect(findLabelled(closeName)).toBeNull();
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(findLabelled(translate('resume.title'))?.getAttribute('role')).toBe('dialog');
    expect(document.querySelector('[aria-hidden="true"].bg-scrim-deep')).not.toBeNull();
  });

  it('opens the log from the return sheet, which is back once the log closes', () => {
    const props = sheetProps({ shouldOfferResume: true });
    mount(<GameSheets {...props} />);
    press('Journal');
    expect(props.onOpen).toHaveBeenCalledWith('log');
    const inLog = sheetProps({ shouldOfferResume: true, sheet: 'log' });
    mount(<GameSheets {...inLog} />);
    expect(countDialogs()).toBe(1);
    expect(findLabelled(translate('resume.title'))).toBeNull();
    press(i18next.t('sheet.close', { ns: 'common' }));
    expect(inLog.onOpen).toHaveBeenCalledWith(null);
    mount(<GameSheets {...sheetProps({ shouldOfferResume: true, sheet: null })} />);
    expect(findLabelled(translate('resume.title'))).not.toBeNull();
  });

  it.each(['menu', 'own-seat', 'reactions', 'development', 'progress'] as const)(
    'shows the return sheet alone when the robot takes the seat while the %s sheet is open',
    (sheet) => {
      mount(<GameSheets {...sheetProps({ shouldOfferResume: true, sheet })} />);
      expect(countDialogs()).toBe(1);
      expect(findLabelled(translate('resume.title'))?.getAttribute('role')).toBe('dialog');
    },
  );
});
