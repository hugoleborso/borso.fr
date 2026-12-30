import { describe, expect, it } from 'vitest';
import {
  describeBallot,
  isTallyShown,
  projectPointsBySongId,
  selectCloseIntent,
  selectVoteHeaderAction,
  selectVotePageState,
} from './setlist-vote.core';

// @FollowsBlueprint test-pure-unit
describe('selectVotePageState', () => {
  it('waits while the board has not arrived', () => {
    expect(selectVotePageState({ hasBoard: false, status: 'voting', isClosingOpen: false })).toBe(
      'loading',
    );
  });

  it('shows the deck while the vote is open', () => {
    expect(selectVotePageState({ hasBoard: true, status: 'voting', isClosingOpen: false })).toBe(
      'voting',
    );
  });

  it('shows the proposal once the closing is asked for', () => {
    expect(selectVotePageState({ hasBoard: true, status: 'voting', isClosingOpen: true })).toBe(
      'closing',
    );
  });

  it('shows neither on a setlist that is not in its voting phase', () => {
    expect(selectVotePageState({ hasBoard: true, status: 'locked', isClosingOpen: false })).toBe(
      'locked',
    );
    expect(selectVotePageState({ hasBoard: true, status: 'locked', isClosingOpen: true })).toBe(
      'locked',
    );
  });
});

describe('the vote page projections', () => {
  const SONGS = [
    { id: 'song-a', title: 'A', artist: 'Artist A' },
    { id: 'song-b', title: 'B', artist: 'Artist B' },
  ];

  it('reads the points of every song in the deck', () => {
    expect(projectPointsBySongId(SONGS, (songId) => (songId === 'song-a' ? 2 : 0))).toEqual({
      'song-a': 2,
      'song-b': 0,
    });
    expect(projectPointsBySongId([], () => 0)).toEqual({});
  });
});

describe('selectCloseIntent', () => {
  it('reviews the proposal once a song carries points', () => {
    expect(selectCloseIntent(1)).toBe('review-proposal');
  });

  it('locks the setlist as it stands when nobody scored', () => {
    expect(selectCloseIntent(0)).toBe('lock-unchanged');
  });
});

describe('selectVoteHeaderAction', () => {
  it('offers to close a running vote, to go back while closing, and to open one otherwise', () => {
    expect(selectVoteHeaderAction('voting')).toBe('close-vote');
    expect(selectVoteHeaderAction('closing')).toBe('back-to-vote');
    expect(selectVoteHeaderAction('locked')).toBe('open-vote');
    expect(selectVoteHeaderAction('loading')).toBe('open-vote');
  });
});

describe('the vote and results panels', () => {
  it('shows one panel at a time while the vote is open', () => {
    expect(isTallyShown('voting', 'ballot')).toBe(false);
    expect(isTallyShown('voting', 'results')).toBe(true);
  });

  it('shows only the results once the vote is not open', () => {
    expect(isTallyShown('locked', 'ballot')).toBe(true);
  });

  it('leaves the screen to the two lists of the proposal while closing', () => {
    expect(isTallyShown('closing', 'results')).toBe(false);
    expect(isTallyShown('loading', 'results')).toBe(false);
  });
});

// @FollowsBlueprint test-pure-unit
describe('describeBallot', () => {
  const deck = {
    isVoting: true,
    panel: 'ballot',
    isMemberKnown: true,
    isDeck: true,
    areSongsRead: true,
  } as const;
  const hidden = { isShown: false, isCardAlone: false, isDeckShown: false, isListShown: false };

  it('gives the page to one card, or lists the songs', () => {
    const view = { ...hidden, isShown: true };
    expect(describeBallot(deck)).toEqual({ ...view, isCardAlone: true, isDeckShown: true });
    expect(describeBallot({ ...deck, isDeck: false })).toEqual({ ...view, isListShown: true });
  });

  it('keeps the layout of the card while the songs are not read', () => {
    expect(describeBallot({ ...deck, areSongsRead: false })).toEqual({
      ...hidden,
      isShown: true,
      isCardAlone: true,
    });
  });

  it('hides the ballot out of a vote, beside the results, and from an unknown member', () => {
    expect(describeBallot({ ...deck, isVoting: false })).toEqual(hidden);
    expect(describeBallot({ ...deck, panel: 'results' })).toEqual(hidden);
    expect(describeBallot({ ...deck, isMemberKnown: false })).toEqual(hidden);
  });
});
