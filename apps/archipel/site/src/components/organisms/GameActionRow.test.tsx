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
    onToggleBuild: vi.fn(),
    onCorner: vi.fn(),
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

  it('leaves the room of its label to the sentence of a refusal', () => {
    const log = { ...LOG, shape: 'refusal' } as const;
    const corner = { kind: 'vote-done', action: VOTE, tally: TALLY } as const;
    mount(<GameActionRow {...rowProps({ corner, log })} />);
    expect(findMain()?.querySelector('.sr-only')?.textContent).toBe(translate('corner.vote-done'));
    expect(document.querySelector('[data-testid=action-tally]')?.textContent).toBe('1/3');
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

  it.each([
    { corner: { kind: 'end-turn', action: { type: 'end-turn' } } },
    { corner: { kind: 'vote-done', action: VOTE, tally: TALLY } },
  ] as const)(
    'keeps the log alone during a draft, with no « $corner.kind » to press',
    ({ corner }) => {
      mount(<GameActionRow {...rowProps({ mode: 'draft', corner })} />);
      expect([...document.querySelectorAll('button')].map((button) => button.ariaLabel)).toEqual([
        translate('logStrip'),
      ]);
      expect(document.querySelector('[data-testid=action-row]')).not.toBeNull();
    },
  );

  it('shows the setup steps during the opening placement', () => {
    mount(<GameActionRow {...rowProps({ mode: 'setup', setupStep: 1 })} />);
    expect(findLabelled(translate('setup.label'))?.children).toHaveLength(4);
  });
});
