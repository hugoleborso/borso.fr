// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import type { LogEntry } from '@site/lib/log-entries.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogSheet } from './LogSheet';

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

const translate = i18next.getFixedT(null, 'log');

const ENTRIES: readonly LogEntry[] = [
  {
    key: 'roll',
    seat: 0,
    parts: [{ kind: 'dice', dice: [3, 4] }],
    sentence: 'roll',
    refusal: null,
    filter: 'dice',
  },
  {
    key: 'road',
    seat: 1,
    parts: [{ kind: 'icon', concept: 'action.place-road' }],
    sentence: 'place-road',
    refusal: null,
    filter: 'builds',
  },
  {
    key: 'refused',
    seat: null,
    parts: [],
    sentence: 'roll',
    refusal: 'not-your-turn',
    filter: null,
  },
];

function seatOf(seat: number) {
  return {
    name: seat === 0 ? 'Camille' : 'Hugo',
    colour: seat === 0 ? ('red' as const) : ('blue' as const),
    isBot: false,
  };
}

function sentenceOf(entry: LogEntry): string {
  return entry.key;
}

const listFigures = (root: Element | null) =>
  [...(root?.querySelectorAll<HTMLElement>('[data-figure-icon]') ?? [])].map(
    (figure) => `${figure.dataset.figureColour ?? ''} ${figure.dataset.figureIcon ?? ''}`,
  );

// @FollowsBlueprint test-component-render
describe('LogSheet', () => {
  it('holds the hidden sentences of its lines inside the list, so the sheet around it never scrolls', () => {
    mount(
      <LogSheet
        entries={ENTRIES}
        reactions={[]}
        ownColour="red"
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={vi.fn()}
      />,
    );
    const hidden = document.querySelector('ol .sr-only');
    expect(hidden).not.toBeNull();
    expect(document.querySelector('ol')?.className.split(' ')).toContain('relative');
  });

  it('lists every line, then only the dice once that filter is chosen', () => {
    mount(
      <LogSheet
        entries={ENTRIES}
        reactions={[]}
        ownColour="red"
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={vi.fn()}
      />,
    );
    expect(document.querySelectorAll('ol li')).toHaveLength(3);
    press(translate('filter.dice'));
    expect(document.querySelectorAll('ol li')).toHaveLength(1);
    expect(getButton(translate('filter.dice')).getAttribute('aria-pressed')).toBe('true');
  });

  it('lists the reactions heard on its reactions tab, from a seat or a spectator', () => {
    mount(
      <LogSheet
        entries={ENTRIES}
        reactions={[
          { id: 2, from: null, reaction: 'wow', target: 1 },
          { id: 1, from: 0, reaction: 'cheer', target: null },
        ]}
        ownColour="red"
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={vi.fn()}
      />,
    );
    press(translate('filter.reactions'));
    expect(getButton(translate('filter.reactions')).getAttribute('aria-pressed')).toBe('true');
    const lines = [...document.querySelectorAll('ol li')];
    expect(lines.map((line) => line.textContent)).toEqual([
      `Hugo${i18next.t('reaction.wow', { ns: 'game' })}`,
      `Camille${i18next.t('reaction.cheer', { ns: 'game' })}`,
    ]);
    expect(lines[0]?.querySelectorAll('svg')).toHaveLength(3);
    expect(lines[1]?.querySelectorAll('svg')).toHaveLength(2);
    press(translate('filter.all'));
    expect(document.querySelectorAll('ol li')).toHaveLength(3);
  });

  it('shows a build by its piece, in the colour of who built, and its filter in the own colour', () => {
    mount(
      <LogSheet
        entries={ENTRIES}
        reactions={[]}
        ownColour="red"
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={vi.fn()}
      />,
    );
    expect(listFigures(document.querySelector('ol'))).toEqual(['blue road-rising']);
    expect(listFigures(getButton(translate('filter.builds')))).toEqual(['red settlement']);
  });

  it('closes from its close button', () => {
    const onDismiss = vi.fn();
    mount(
      <LogSheet
        entries={ENTRIES}
        reactions={[]}
        ownColour="red"
        seatOf={seatOf}
        sentenceOf={sentenceOf}
        onDismiss={onDismiss}
      />,
    );
    press(translate('close'));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
