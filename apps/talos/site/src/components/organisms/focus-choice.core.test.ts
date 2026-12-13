import { describe, expect, it } from 'vitest';
import {
  addOwnCandidate,
  buildChoiceList,
  buildFocusItems,
  canValidateSelection,
  readHorizon,
  readOwnTitle,
  selectInitialSelection,
  selectRank,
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
  it('keeps candidates in tap order and releases one so the next ranks move up', () => {
    const three = toggleCandidate(toggleCandidate(toggleCandidate([], 4), 0), 2);
    expect(three).toEqual([4, 0, 2]);
    expect(toggleCandidate(three, 5)).toEqual([4, 0, 2, 5]);
    expect(toggleCandidate(three, 4)).toEqual([0, 2]);
  });

  it('keeps eight at most', () => {
    const eight = [0, 1, 2, 3, 4, 5, 6, 7];
    expect(toggleCandidate(eight, 8)).toEqual(eight);
  });
});

describe('selectRank', () => {
  it('numbers a kept candidate from one in tap order, and a free one not at all', () => {
    expect(selectRank([4, 0], 4)).toBe(1);
    expect(selectRank([4, 0], 0)).toBe(2);
    expect(selectRank([4, 0], 2)).toBeNull();
  });
});

describe('canValidateSelection', () => {
  it('needs one kept candidate, however many', () => {
    expect(canValidateSelection([])).toBe(false);
    expect(canValidateSelection([0])).toBe(true);
    expect(canValidateSelection([0, 1, 2, 3])).toBe(true);
  });
});

describe('buildChoiceList', () => {
  it('lists the current focus first, then the candidates it does not already hold', () => {
    expect(
      buildChoiceList([{ title: 'relancer acme ', horizon: '2026-12-20' }], [ATLAS, ACME]),
    ).toEqual([{ title: 'relancer acme ', why: null, horizon: '2026-12-20', topic: null }, ATLAS]);
  });

  it('lists once a candidate that differs from the current focus by its accents only', () => {
    const summer = { title: 'preparer l’ete', why: null, horizon: null, topic: null };
    expect(buildChoiceList([{ title: 'Préparer l’été' }], [summer])).toEqual([
      { title: 'Préparer l’été', why: null, horizon: null, topic: null },
    ]);
  });
});

describe('selectInitialSelection', () => {
  it('keeps the current focus in its order', () => {
    expect(selectInitialSelection(2)).toEqual([0, 1]);
    expect(selectInitialSelection(0)).toEqual([]);
  });
});

describe('readOwnTitle', () => {
  it('trims a valid title, and refuses an empty one, a duplicate or a forbidden character', () => {
    expect(readOwnTitle([ATLAS], '  Préparer Noël ')).toBe('Préparer Noël');
    expect(readOwnTitle([ATLAS], '   ')).toBeNull();
    expect(readOwnTitle([ATLAS], 'livrer la REVUE atlas')).toBeNull();
    expect(readOwnTitle([ATLAS, SPORT], 'reprendre le sport')).toBeNull();
    expect(readOwnTitle([ATLAS], 'a | b')).toBeNull();
    expect(readOwnTitle([ATLAS], '**gras**')).toBeNull();
  });
});

describe('addOwnCandidate', () => {
  it('appends the title as a bare candidate and keeps it last', () => {
    expect(addOwnCandidate([ATLAS, SPORT], [1], 'Préparer Noël')).toEqual({
      list: [ATLAS, SPORT, { title: 'Préparer Noël', why: null, horizon: null, topic: null }],
      selection: [1, 2],
    });
  });

  it('leaves the title free when eight are already kept', () => {
    const eight = [0, 1, 2, 3, 4, 5, 6, 7];
    const list = eight.map((index) => ({ ...ATLAS, title: `Sujet ${String(index)}` }));
    expect(addOwnCandidate(list, eight, 'Préparer Noël').selection).toEqual(eight);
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
