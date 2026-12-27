// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act, type ComponentProps, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LogButton } from './LogButton';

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

function buttonProps(
  change: Partial<ComponentProps<typeof LogButton>>,
): ComponentProps<typeof LogButton> {
  return {
    shape: 'wide',
    latest: null,
    shakeKey: 0,
    seatOf: () => ({ name: 'Hugo', colour: 'blue', isBot: false }),
    sentenceOf: () => 'line',
    onOpenLog: vi.fn(),
    ...change,
  };
}

// @FollowsBlueprint test-component-render
describe('LogButton', () => {
  it('shows the latest log line, shaking on a refusal, and opens the log', () => {
    const props = buttonProps({
      shape: 'refusal',
      latest: {
        key: 'refused',
        seat: 1,
        parts: [],
        sentence: 'roll',
        refusal: 'not-your-turn',
        filter: null,
      },
    });
    mount(<LogButton {...props} />);
    expect(getButton(translate('logStrip')).className).toContain('animate-shake');
    press(translate('logStrip'));
    expect(props.onOpenLog).toHaveBeenCalledOnce();
  });

  it("shows after a roll the roller's gain, then the dot of each other seat with its own", () => {
    const seats = ['Théo', 'Léa'];
    const props = buttonProps({
      seatOf: (seat) => ({ name: seats[seat] ?? '', colour: 'blue', isBot: false }),
      latest: {
        key: 'record-4',
        seat: 0,
        parts: [
          { kind: 'dice', dice: [5, 4] },
          { kind: 'gain', seat: null, cards: [{ card: 'ore', count: 2 }] },
          { kind: 'gain', seat: 1, cards: [{ card: 'wood', count: 1 }] },
        ],
        sentence: 'roll',
        refusal: null,
        filter: 'dice',
      },
    });
    mount(<LogButton {...props} />);
    const gains = [...document.querySelectorAll('[data-testid="log-gain"]')].map(
      (gain) => gain.textContent,
    );
    expect(gains).toEqual(['2', 'Léa1']);
  });

  it('keeps every gain of a roll whole, with three gaining seats, by wrapping onto a second line', () => {
    const seats = ['Théo', 'Maximiliennne', 'Bérangère-Anne', 'Clémentine'];
    const props = buttonProps({
      seatOf: (seat) => ({ name: seats[seat] ?? '', colour: 'blue', isBot: false }),
      latest: {
        key: 'record-9',
        seat: 0,
        parts: [
          { kind: 'dice', dice: [3, 3] },
          { kind: 'gain', seat: 1, cards: [{ card: 'wood', count: 2 }] },
          { kind: 'gain', seat: 2, cards: [{ card: 'brick', count: 1 }] },
          {
            kind: 'gain',
            seat: 3,
            cards: [
              { card: 'wheat', count: 1 },
              { card: 'ore', count: 1 },
            ],
          },
        ],
        sentence: 'roll',
        refusal: null,
        filter: 'dice',
      },
    });
    mount(<LogButton {...props} />);
    const gains = [...document.querySelectorAll('[data-testid="log-gain"]')];
    expect(gains.map((gain) => gain.textContent)).toEqual([
      'Maximiliennne2',
      'Bérangère-Anne1',
      'Clémentine11',
    ]);
    for (const gain of gains) {
      expect(gain.className).toContain('shrink-0');
      expect(gain.querySelector('.truncate')).toBeNull();
      expect(gain.querySelector('.sr-only')).not.toBeNull();
    }
    expect(gains[0]?.parentElement?.className).toContain('flex-wrap');
  });

  it('keeps a theft between two long names on one line, each name cut only by the room left', () => {
    const props = buttonProps({
      seatOf: (seat) => ({ name: 'W'.repeat(23) + String(seat), colour: 'blue', isBot: false }),
      latest: {
        key: 'record-5',
        seat: 0,
        parts: [
          { kind: 'icon', concept: 'action.steal' },
          { kind: 'seat', seat: 1 },
        ],
        sentence: 'steal',
        refusal: null,
        filter: null,
      },
    });
    mount(<LogButton {...props} />);
    const thief = document.querySelector('[data-log-name]');
    const parts = thief?.nextElementSibling;
    expect(parts?.className).toContain('contents');
    expect(thief?.className).not.toContain('shrink-999');
    const [victim] = parts?.querySelectorAll('.truncate') ?? [];
    expect(victim?.textContent).toBe(`${'W'.repeat(23)}1`);
    expect(victim?.className).not.toContain('max-w');
  });

  it('is a round button with no line when the player acts', () => {
    const latest = {
      key: 'road',
      seat: 0,
      parts: [],
      sentence: 'place-road',
      refusal: null,
      filter: null,
    } as const;
    mount(<LogButton {...buttonProps({ shape: 'round', latest })} />);
    expect(getButton(translate('logStrip')).textContent).toBe('');
    mount(<LogButton {...buttonProps({ latest })} />);
    expect(getButton(translate('logStrip')).textContent).toContain('Hugo');
  });
});
