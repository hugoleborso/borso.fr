import type { OwnHand } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import {
  addPickedResource,
  countResourcesToPick,
  findDevelopmentPlay,
  projectDevelopmentCards,
  requiresResourcePick,
} from './development-cards.core';
import { makeFixtureView } from './game-cache.test-utils';

const OWN_HAND: OwnHand = {
  hand: {},
  developmentCards: {},
  developmentCardsBoughtThisTurn: {},
  peek: null,
  progressCards: null,
};

// @FollowsBlueprint test-pure-unit
describe('projectDevelopmentCards', () => {
  it('lists each card kind with its count and its legal plays', () => {
    const view = makeFixtureView({
      legalActions: [{ type: 'play-development-card', card: { kind: 'knight' } }],
      ownHand: { ...OWN_HAND, developmentCards: { knight: 2, monopoly: 1 } },
    });
    const [knight, roads, plenty, monopoly] = projectDevelopmentCards(view);
    expect(knight).toEqual({
      kind: 'knight',
      count: 2,
      plays: [{ kind: 'knight' }],
      refusal: null,
    });
    expect(roads?.count).toBe(0);
    expect(roads?.refusal).toBe('none-held');
    expect(plenty?.plays).toEqual([]);
    expect(monopoly).toEqual({
      kind: 'monopoly',
      count: 1,
      plays: [],
      refusal: 'wrong-phase',
    });
    expect(projectDevelopmentCards(makeFixtureView({ ownHand: null }))[0]?.count).toBe(0);
  });
});

describe('findDevelopmentPlay', () => {
  const plays = [
    { kind: 'monopoly', resource: 'ore' },
    { kind: 'year-of-plenty', resources: ['wood', 'ore'] },
  ] as const;

  it('needs the picked resources of a monopoly or a year of plenty', () => {
    expect(findDevelopmentPlay(plays, ['ore'])).toEqual(plays[0]);
    expect(findDevelopmentPlay(plays, ['wood'])).toBeNull();
    expect(findDevelopmentPlay(plays, ['ore', 'wood'])).toEqual(plays[1]);
    expect(findDevelopmentPlay(plays, ['wood', 'ore'])).toEqual(plays[1]);
    expect(findDevelopmentPlay(plays, ['ore', 'brick'])).toBeNull();
  });

  it('plays a knight or road building straight away', () => {
    expect(findDevelopmentPlay([{ kind: 'knight' }], [])).toEqual({ kind: 'knight' });
    expect(findDevelopmentPlay([{ kind: 'road-building' }], [])).toEqual({ kind: 'road-building' });
  });
});

describe('countResourcesToPick', () => {
  it('asks one resource for a monopoly, two for a year of plenty, none otherwise', () => {
    expect(countResourcesToPick('monopoly')).toBe(1);
    expect(countResourcesToPick('year-of-plenty')).toBe(2);
    expect(countResourcesToPick('knight')).toBe(0);
  });
});

describe('addPickedResource', () => {
  it('adds a pick, and drops the oldest once enough are picked', () => {
    expect(addPickedResource(['wood'], 'ore', 2)).toEqual(['wood', 'ore']);
    expect(addPickedResource(['wood', 'ore'], 'brick', 2)).toEqual(['ore', 'brick']);
  });
});

describe('requiresResourcePick', () => {
  it('asks for resources only when a card that takes some can be played', () => {
    const play = { kind: 'monopoly', resource: 'ore' } as const;
    const monopoly = { kind: 'monopoly', count: 1, plays: [play], refusal: null } as const;
    expect(requiresResourcePick(monopoly)).toBe(true);
    expect(requiresResourcePick({ ...monopoly, plays: [] })).toBe(false);
    expect(
      requiresResourcePick({
        kind: 'knight',
        count: 1,
        plays: [{ kind: 'knight' }],
        refusal: null,
      }),
    ).toBe(false);
  });
});
