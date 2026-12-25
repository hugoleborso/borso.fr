import { buildFixtureView } from '@site/components/organisms/board-fixtures.core';
import { describe, expect, it } from 'vitest';
import { projectBank, selectBankConcept, selectBankLabelKey } from './bank.core';
import { makeFixtureView } from './game-cache.test-utils';

// @FollowsBlueprint test-pure-unit
describe('projectBank', () => {
  it('counts each resource and the development deck in a classic game', () => {
    const view = makeFixtureView({ bank: { wood: 3, ore: 19 } });
    expect(projectBank(view)).toEqual([
      { kind: 'wood', count: 3 },
      { kind: 'brick', count: 0 },
      { kind: 'wheat', count: 0 },
      { kind: 'wool', count: 0 },
      { kind: 'ore', count: 19 },
      { kind: 'development', count: 25 },
    ]);
  });

  it('counts each commodity in a cities game, which has no development deck', () => {
    const kinds = projectBank(buildFixtureView('cities', 'midgame')).map((pile) => pile.kind);
    expect(kinds).toEqual(['wood', 'brick', 'wheat', 'wool', 'ore', 'paper', 'cloth', 'coin']);
  });
});

describe('the look and the name of a pile', () => {
  it('draws and names the development deck apart from the cards', () => {
    expect(selectBankConcept('development')).toBe('development-card.year-of-plenty');
    expect(selectBankLabelKey('development')).toBe('build.development-card');
    expect(selectBankConcept('wood')).toBe('resource.wood');
    expect(selectBankLabelKey('wood')).toBe('resource.wood');
  });
});
