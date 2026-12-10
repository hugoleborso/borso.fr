import { describe, expect, it } from 'vitest';
import {
  buildFocusItems,
  readHorizon,
  selectRank,
  selectRequiredCount,
  selectWeekStart,
  toggleCandidate,
} from './focus-choice.core';

const ATLAS = {
  title: 'Livrer la revue Atlas',
  why: 'La revue de jeudi décide du budget.',
  horizon: '2026-12-10',
  topic: 'second-brain/projets/revue-atlas',
};
const SPORT = { title: 'Reprendre le sport', why: null, horizon: null, topic: null };
const ACME = { title: 'Relancer Acme', why: 'Sans nouvelles.', horizon: '2026-12-12', topic: null };

// @FollowsBlueprint test-pure-unit
describe('toggleCandidate', () => {
  it('keeps candidates in tap order, three at most, and releases one so the next ranks move up', () => {
    const three = toggleCandidate(toggleCandidate(toggleCandidate([], 4), 0), 2);
    expect(three).toEqual([4, 0, 2]);
    expect(toggleCandidate(three, 5)).toEqual([4, 0, 2]);
    expect(toggleCandidate(three, 4)).toEqual([0, 2]);
  });
});

describe('selectRank', () => {
  it('numbers a kept candidate from one in tap order, and a free one not at all', () => {
    expect(selectRank([4, 0], 4)).toBe(1);
    expect(selectRank([4, 0], 0)).toBe(2);
    expect(selectRank([4, 0], 2)).toBeNull();
  });
});

describe('selectRequiredCount', () => {
  it('asks for three, or every candidate when fewer are offered', () => {
    expect(selectRequiredCount(6)).toBe(3);
    expect(selectRequiredCount(2)).toBe(2);
    expect(selectRequiredCount(0)).toBe(0);
  });
});

describe('selectWeekStart', () => {
  it('reads the Monday on or after the day the review ran', () => {
    expect(selectWeekStart('2026-12-06T18:00:00+01:00')).toBe('2026-12-07');
    expect(selectWeekStart('2026-12-07T08:00:00+01:00')).toBe('2026-12-07');
    expect(selectWeekStart('2026-12-08')).toBe('2026-12-14');
  });

  it('has no week without a readable date', () => {
    expect(selectWeekStart(null)).toBeNull();
    expect(selectWeekStart('hier soir')).toBeNull();
  });
});

describe('readHorizon', () => {
  it('reads the edited horizon, else the candidate one, else nothing', () => {
    expect(readHorizon(ATLAS, new Map([[0, '2026-12-20']]), 0)).toBe('2026-12-20');
    expect(readHorizon(ATLAS, new Map([[1, '2026-12-20']]), 0)).toBe('2026-12-10');
    expect(readHorizon(SPORT, new Map(), 1)).toBe('');
  });
});

describe('buildFocusItems', () => {
  it('writes the kept candidates in rank order with their why, topic and horizon', () => {
    const candidates = [ATLAS, SPORT, ACME];
    expect(buildFocusItems(candidates, [2, 0, 1], new Map([[2, '']]))).toEqual([
      { title: 'Relancer Acme', why: 'Sans nouvelles.' },
      {
        title: 'Livrer la revue Atlas',
        why: 'La revue de jeudi décide du budget.',
        horizon: '2026-12-10',
        topic: 'second-brain/projets/revue-atlas',
      },
      { title: 'Reprendre le sport' },
    ]);
  });

  it('skips an index no candidate holds', () => {
    expect(buildFocusItems([SPORT], [3, 0], new Map())).toEqual([{ title: 'Reprendre le sport' }]);
  });
});
