// @vitest-environment jsdom
import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { FIXTURE_TABLE } from './game-cache.test-utils';
import { usePlayerNames } from './player-name.hook';

declare global {
  var IS_REACT_ACT_ENVIRONMENT: boolean;
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const SEATS = [0, 1, 2, 3, 4] as const;

function NamesProbe() {
  const nameOf = usePlayerNames(FIXTURE_TABLE);
  return (
    <ol>
      {SEATS.map((seat) => (
        <li key={seat}>{nameOf(seat)}</li>
      ))}
    </ol>
  );
}

const stage: { root: Root | null; container: HTMLDivElement | null } = {
  root: null,
  container: null,
};

// @FollowsBlueprint test-hook-probe
describe('usePlayerNames', () => {
  beforeAll(async () => {
    await i18next.changeLanguage('fr');
  });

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

  it('names a human by nickname, a bot by its level and an empty seat by nothing', () => {
    act(() => {
      stage.root?.render(<NamesProbe />);
    });
    const names = [...document.querySelectorAll('li')].map((item) => item.textContent);
    expect(names).toEqual(['Camille', 'Hugo', 'Robot amateur', 'Inès', '']);
  });

  it('names a bot in English from the same level word', async () => {
    await act(async () => {
      await i18next.changeLanguage('en');
    });
    act(() => {
      stage.root?.render(<NamesProbe />);
    });
    expect(document.querySelectorAll('li')[2]?.textContent).toBe('Amateur bot');
    await act(async () => {
      await i18next.changeLanguage('fr');
    });
  });
});
