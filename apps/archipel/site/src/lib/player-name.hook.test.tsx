import '@site/i18n/i18n.setup';
import i18next from 'i18next';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
    expect(names).toEqual(['Camille', 'Hugo', i18next.t('bot.casual', { ns: 'game' }), 'Inès', '']);
  });
});
