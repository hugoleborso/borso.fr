import { describe, expect, it } from 'vitest';
import {
  buildSetlistIndexRows,
  type IndexSession,
  type IndexSetlist,
  isPracticeSetlist,
  isSetlistListShown,
  selectConcertSessionId,
} from './setlist-index.core';

const EARLIER_CONCERT: IndexSession = {
  id: 'concert-1',
  kind: 'concert',
  date: '2026-08-01T20:00:00.000Z',
  venue: 'Le Petit Bain',
};
const MIDDLE_CONCERT: IndexSession = {
  id: 'concert-2',
  kind: 'concert',
  date: '2026-09-01T20:00:00.000Z',
  venue: 'La Boule Noire',
};
const LATER_PRACTICE: IndexSession = {
  id: 'practice-1',
  kind: 'practice',
  date: '2026-10-01T20:00:00.000Z',
  venue: null,
};

function setlist(overrides: Partial<IndexSetlist> & { id: string }): IndexSetlist {
  return { name: '', status: 'locked', songCount: 0, sessionIds: [], ...overrides };
}

describe('buildSetlistIndexRows', () => {
  it('resolves every session carrying the setlist', () => {
    const rows = buildSetlistIndexRows(
      [setlist({ id: 'a', name: 'Set 1', songCount: 4, sessionIds: ['concert-1', 'practice-1'] })],
      [EARLIER_CONCERT, LATER_PRACTICE],
    );
    expect(rows).toEqual([
      {
        id: 'a',
        name: 'Set 1',
        isVoting: false,
        songCount: 4,
        sessions: [LATER_PRACTICE, EARLIER_CONCERT],
      },
    ]);
  });

  it('marks a setlist still under vote', () => {
    const rows = buildSetlistIndexRows([setlist({ id: 'a', status: 'voting' })], []);
    expect(rows[0]?.isVoting).toBe(true);
  });

  it('drops a session identifier no loaded session answers', () => {
    const rows = buildSetlistIndexRows(
      [setlist({ id: 'a', sessionIds: ['deleted-session'] })],
      [EARLIER_CONCERT],
    );
    expect(rows[0]?.sessions).toEqual([]);
  });

  it('puts the setlists no session carries first', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'attached', name: 'Set 1', sessionIds: ['concert-1'] }),
        setlist({ id: 'loose', name: 'Set 2' }),
      ],
      [EARLIER_CONCERT],
    );
    expect(rows.map((row) => row.id)).toEqual(['loose', 'attached']);
  });

  it('orders the attached ones by their latest session, most recent first', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'older', name: 'Set 1', sessionIds: ['concert-1'] }),
        setlist({ id: 'newer', name: 'Set 2', sessionIds: ['practice-1'] }),
      ],
      [EARLIER_CONCERT, LATER_PRACTICE],
    );
    expect(rows.map((row) => row.id)).toEqual(['newer', 'older']);
  });

  it('puts them first whichever order the rows came back in', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'loose', name: 'Set 2' }),
        setlist({ id: 'attached', name: 'Set 1', sessionIds: ['concert-1'] }),
      ],
      [EARLIER_CONCERT],
    );
    expect(rows.map((row) => row.id)).toEqual(['loose', 'attached']);
  });

  it('orders the setlists no session carries by their name', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'third', name: 'Rappel' }),
        setlist({ id: 'first', name: 'Filage' }),
        setlist({ id: 'second', name: 'Première partie' }),
      ],
      [EARLIER_CONCERT],
    );
    expect(rows.map((row) => row.id)).toEqual(['first', 'second', 'third']);
  });

  it('ranks a setlist by its latest session, not by the oldest one carrying it', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'middle', name: 'Set 1', sessionIds: ['concert-2'] }),
        setlist({ id: 'spanning', name: 'Set 2', sessionIds: ['concert-1', 'practice-1'] }),
      ],
      [EARLIER_CONCERT, MIDDLE_CONCERT, LATER_PRACTICE],
    );
    expect(rows.map((row) => row.id)).toEqual(['spanning', 'middle']);
  });

  it('breaks a tie on the name, so the order never depends on the rows order', () => {
    const rows = buildSetlistIndexRows(
      [
        setlist({ id: 'second', name: 'Rappel', sessionIds: ['concert-1'] }),
        setlist({ id: 'first', name: 'Filage', sessionIds: ['concert-1'] }),
      ],
      [EARLIER_CONCERT],
    );
    expect(rows.map((row) => row.id)).toEqual(['first', 'second']);
  });

  it('holds no row when the band has written no setlist', () => {
    expect(buildSetlistIndexRows([], [EARLIER_CONCERT])).toEqual([]);
  });
});

describe('selectConcertSessionId', () => {
  const A_PRACTICE: IndexSession = {
    id: 'practice-1',
    kind: 'practice',
    date: '2026-10-01T20:00:00.000Z',
    venue: null,
  };

  it('names no concert for a setlist the band only rehearses from', () => {
    expect(selectConcertSessionId([A_PRACTICE])).toBe(null);
  });

  it('names no concert for a setlist attached to nothing at all', () => {
    expect(selectConcertSessionId([])).toBe(null);
  });

  it('names the concert, ignoring a practice dated later', () => {
    expect(selectConcertSessionId([A_PRACTICE, MIDDLE_CONCERT])).toBe('concert-2');
  });

  it('names the latest concert when the setlist is played at two of them', () => {
    expect(selectConcertSessionId([EARLIER_CONCERT, MIDDLE_CONCERT])).toBe('concert-2');
    expect(selectConcertSessionId([MIDDLE_CONCERT, EARLIER_CONCERT])).toBe('concert-2');
  });
});

describe('isPracticeSetlist', () => {
  const sessions = [EARLIER_CONCERT, LATER_PRACTICE];

  it('calls a setlist linked to practices only a practice setlist', () => {
    expect(isPracticeSetlist([LATER_PRACTICE.id], sessions)).toBe(true);
  });

  it('keeps a setlist that a concert uses, or that no known session uses, out of practice', () => {
    expect(isPracticeSetlist([LATER_PRACTICE.id, EARLIER_CONCERT.id], sessions)).toBe(false);
    expect(isPracticeSetlist([], sessions)).toBe(false);
    expect(isPracticeSetlist(['deleted-session'], sessions)).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('isSetlistListShown', () => {
  it('shows the setlists known so far, and an empty list only once it is read', () => {
    expect(isSetlistListShown('read', 0)).toBe(true);
    expect(isSetlistListShown('unread', 1)).toBe(true);
    expect(isSetlistListShown('unread', 0)).toBe(false);
    expect(isSetlistListShown('loading', 0)).toBe(false);
  });
});
