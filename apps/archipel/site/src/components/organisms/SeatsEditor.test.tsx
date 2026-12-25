// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import { DEFAULT_DRAFT, type GameDraft } from '@site/lib/game-draft.core';
import i18next from 'i18next';
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SeatsEditor } from './SeatsEditor';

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

type DraftChange = (current: GameDraft) => GameDraft;

function applyChanges(changes: readonly (readonly [DraftChange])[], draft: GameDraft): GameDraft {
  return changes.reduce<GameDraft>((current, [change]) => change(current), draft);
}

// @FollowsBlueprint test-component-render
describe('SeatsEditor', () => {
  it('adds a seat and turns an open seat into a bot', () => {
    const onChange = vi.fn<(change: DraftChange) => void>();
    mount(<SeatsEditor draft={DEFAULT_DRAFT} onChange={onChange} canRemoveAt={() => true} />);
    press(translate('seats.add'));
    press(translate('seats.make-bot'));
    const changed = applyChanges(onChange.mock.calls, DEFAULT_DRAFT);
    expect(changed.guestSeats.length).toBe(DEFAULT_DRAFT.guestSeats.length + 1);
  });

  it('names the bot styles once a bot sits and shows a locked human seat by name', () => {
    const withBot = {
      ...DEFAULT_DRAFT,
      guestSeats: [{ kind: 'bot', level: 'casual', style: 'merchant' }, { kind: 'open' }],
    } as const;
    mount(
      <SeatsEditor
        draft={withBot}
        onChange={vi.fn()}
        canRemoveAt={() => false}
        lockedSeats={[{ index: 1, name: 'Léa' }]}
      />,
    );
    expect(document.body.textContent).toContain(translate('style.merchant'));
    expect(document.body.textContent).toContain('Léa');
  });

  it('paints each seat in the colour the table gives it, so the bots sheet matches the lobby', () => {
    mount(
      <SeatsEditor
        draft={DEFAULT_DRAFT}
        onChange={vi.fn()}
        canRemoveAt={() => false}
        lockedSeats={[{ index: 0, name: 'Léa' }]}
        colourAt={(seat) => (seat === 1 ? 'white' : undefined)}
      />,
    );
    const disc = document.querySelector<HTMLElement>('li [style*="background-color"]');
    expect(disc?.style.backgroundColor).toBe('var(--color-player-white)');
  });
});
