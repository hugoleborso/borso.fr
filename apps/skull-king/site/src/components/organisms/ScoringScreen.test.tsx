// @vitest-environment jsdom
import { getNamed, makeFixtureGame, prepareStage, press } from '@site/lib/screen-stage.test-utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ScoringScreen } from './ScoringScreen';

const stage = prepareStage();

beforeEach(() => {
  const game = makeFixtureGame('scoring', 9);
  stage.show(
    <ScoringScreen
      game={game}
      moveFailure={null}
      onMovePhase={vi.fn()}
      onScores={vi.fn()}
      onRoundClosed={vi.fn()}
    />,
    { game },
  );
});

describe('ScoringScreen', () => {
  it('makes the result cards the items of one list', () => {
    const list = getNamed('section', 'Hugo').closest('ul');
    expect(list?.className).toContain('overflow-y-auto');
    expect(
      [...(list?.children ?? [])].map((item) => item.firstElementChild?.getAttribute('aria-label')),
    ).toEqual(['Anne', 'Bart', 'Cleo', 'Dora', 'Elie', 'Fred', 'Gina', 'Hugo']);
  });

  it('shows a refused write in the footer, outside the list', async () => {
    await press('Kraken joué');
    expect(document.querySelector('footer [role="alert"]')).not.toBeNull();
    expect(document.querySelector('ul [role="alert"]')).toBeNull();
  });
});
