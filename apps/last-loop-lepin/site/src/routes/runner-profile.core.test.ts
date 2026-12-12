import { describe, expect, it } from 'vitest';
import {
  findRankedEntry,
  hasRaceEnded,
  isShowingLivePosition,
  selectFinalStanding,
  selectStanding,
  selectLiveEditionSlug,
  formatCurrentRank,
  isLoadingRunnerProfile,
  isOutStanding,
  selectProfileEditionSlug,
  selectRunnerStanding,
} from './runner-profile.core';

// @FollowsBlueprint test-pure-unit
describe('isLoadingRunnerProfile', () => {
  it('is not loading once the request failed', () => {
    expect(isLoadingRunnerProfile(true, false)).toBe(false);
  });

  it('is loading while the runner has not arrived', () => {
    expect(isLoadingRunnerProfile(false, false)).toBe(true);
  });

  it('is not loading once the runner has arrived', () => {
    expect(isLoadingRunnerProfile(false, true)).toBe(false);
  });
});

describe('formatCurrentRank', () => {
  it('shows the empty label for a runner absent from the standings', () => {
    expect(formatCurrentRank(undefined, 'ex aequo', '—')).toBe('—');
  });

  it('shows the tie label for a tied runner', () => {
    expect(formatCurrentRank('ex-aequo', 'ex aequo', '—')).toBe('ex aequo');
  });

  it('shows a numeric rank as a number', () => {
    expect(formatCurrentRank(4, 'ex aequo', '—')).toBe('4');
  });
});

describe('selectRunnerStanding', () => {
  it('shows a runner in race on the loop they are running', () => {
    expect(selectRunnerStanding({ kind: 'in-race', lastLoop: 13 })).toEqual({
      kind: 'in-race',
      loopIndex: 14,
    });
  });

  it('shows a runner out on the loop they did not finish', () => {
    expect(selectRunnerStanding({ kind: 'dnf', outAtLoop: 14, reason: 'late' })).toEqual({
      kind: 'did-not-finish',
      loopIndex: 15,
    });
  });

  it('shows a runner who never left the corral as not started', () => {
    expect(selectRunnerStanding({ kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' })).toEqual({
      kind: 'did-not-start',
      loopIndex: 1,
    });
  });

  it('shows a finisher on the last loop they completed', () => {
    expect(selectRunnerStanding({ kind: 'finisher', lastLoop: 15 })).toEqual({
      kind: 'finisher',
      loopIndex: 15,
    });
  });
});

describe('isOutStanding', () => {
  it('reads a runner who did not finish or did not start as out', () => {
    expect(isOutStanding({ kind: 'did-not-finish', loopIndex: 4 })).toBe(true);
    expect(isOutStanding({ kind: 'did-not-start', loopIndex: 1 })).toBe(true);
  });

  it('reads a runner in race or a finisher as standing', () => {
    expect(isOutStanding({ kind: 'in-race', loopIndex: 4 })).toBe(false);
    expect(isOutStanding({ kind: 'finisher', loopIndex: 15 })).toBe(false);
  });
});

describe('selectProfileEditionSlug', () => {
  it('reads the edition of the path when it names one', () => {
    expect(selectProfileEditionSlug('lepin-2026', 'lepin-2027')).toBe('lepin-2026');
  });

  it('reads the current edition for a short runner path', () => {
    expect(selectProfileEditionSlug('', 'lepin-2027')).toBe('lepin-2027');
  });
});

describe('findRankedEntry', () => {
  it('finds the entry of a runner and answers null for a stranger', () => {
    const camille = { runner: { slug: 'camille' } };
    expect(findRankedEntry([{ runner: { slug: 'alex' } }, camille], 'camille')).toBe(camille);
    expect(findRankedEntry([camille], 'nobody')).toBeNull();
  });
});

describe('selectLiveEditionSlug', () => {
  it('names a live edition only', () => {
    expect(selectLiveEditionSlug({ slug: 'lepin-2027', status: 'live' })).toBe('lepin-2027');
    expect(selectLiveEditionSlug({ slug: 'lepin-2025', status: 'finished' })).toBe('');
    expect(selectLiveEditionSlug(null)).toBe('');
    expect(selectLiveEditionSlug(undefined)).toBe('');
  });
});

describe('selectFinalStanding', () => {
  it('counts the loops a survivor completed and keeps the missed loop of a runner out', () => {
    expect(selectFinalStanding({ kind: 'in-race', lastLoop: 15 })).toEqual({
      kind: 'in-race',
      loopIndex: 15,
    });
    expect(selectFinalStanding({ kind: 'dnf', outAtLoop: 14, reason: 'late' })).toEqual({
      kind: 'did-not-finish',
      loopIndex: 15,
    });
  });
});

describe('selectStanding', () => {
  it('names the loop being run while the race goes on, and the loop reached once it is over', () => {
    expect(selectStanding({ kind: 'in-race', lastLoop: 3 }, false)).toEqual({
      kind: 'in-race',
      loopIndex: 4,
    });
    expect(selectStanding({ kind: 'in-race', lastLoop: 3 }, true)).toEqual({
      kind: 'in-race',
      loopIndex: 3,
    });
  });
});

describe('hasRaceEnded', () => {
  it('ends the race on the standings signal or on the closed edition', () => {
    expect(hasRaceEnded({ status: 'live' }, true)).toBe(true);
    expect(hasRaceEnded({ status: 'finished' }, false)).toBe(true);
    expect(hasRaceEnded({ status: 'live' }, false)).toBe(false);
    expect(hasRaceEnded(undefined, false)).toBe(false);
  });
});

describe('isShowingLivePosition', () => {
  it('shows the position of a runner still in a live race only', () => {
    expect(isShowingLivePosition({ kind: 'in-race', loopIndex: 3 }, 'lepin-2027', false)).toBe(
      true,
    );
    expect(isShowingLivePosition({ kind: 'in-race', loopIndex: 3 }, '', false)).toBe(false);
    expect(
      isShowingLivePosition({ kind: 'did-not-finish', loopIndex: 3 }, 'lepin-2027', false),
    ).toBe(false);
    expect(isShowingLivePosition({ kind: 'in-race', loopIndex: 3 }, 'lepin-2027', true)).toBe(
      false,
    );
  });
});
