import { describe, expect, it } from 'vitest';
import {
  admitReaction,
  isTargetAtTable,
  listQuietSenders,
  nameReactionSender,
  REACTION_WINDOW_MILLISECONDS,
  REACTIONS_PER_WINDOW,
} from './reaction-rate.core';

const NOW = 1_000_000;

// @FollowsBlueprint test-pure-unit
describe('admitReaction', () => {
  it('admits a reaction while fewer than the limit were sent within the window', () => {
    const earlier = Array.from({ length: REACTIONS_PER_WINDOW - 1 }, (_, index) => NOW - index);
    expect(admitReaction(earlier, NOW)).toStrictEqual({
      isAdmitted: true,
      sentAt: [...earlier, NOW],
    });
  });

  it('drops a reaction once the limit was sent within the window, and keeps the recent ones', () => {
    const full = Array.from({ length: REACTIONS_PER_WINDOW }, (_, index) => NOW - index);
    expect(admitReaction(full, NOW)).toStrictEqual({ isAdmitted: false, sentAt: full });
  });

  it('forgets reactions sent a whole window ago', () => {
    const old = Array.from(
      { length: REACTIONS_PER_WINDOW },
      () => NOW - REACTION_WINDOW_MILLISECONDS,
    );
    const justInside = NOW - REACTION_WINDOW_MILLISECONDS + 1;
    expect(admitReaction([...old, justInside], NOW)).toStrictEqual({
      isAdmitted: true,
      sentAt: [justInside, NOW],
    });
  });
});

describe('listQuietSenders', () => {
  it('lists the senders whose every reaction is a whole window old, so the limiter forgets them', () => {
    const windowAgo = NOW - REACTION_WINDOW_MILLISECONDS;
    expect(
      listQuietSenders(
        [
          ['ABCDE:0', [windowAgo - 1, windowAgo]],
          ['ABCDE:1', [windowAgo, windowAgo + 1]],
        ],
        NOW,
      ),
    ).toStrictEqual(['ABCDE:0']);
  });
});

describe('nameReactionSender', () => {
  it('names a seat by its index and every spectator of a game as one sender', () => {
    expect(nameReactionSender('ABCDE', 2)).toBe('ABCDE:2');
    expect(nameReactionSender('ABCDE', 0)).toBe('ABCDE:0');
    expect(nameReactionSender('ABCDE', null)).toBe('ABCDE:spectator');
  });
});

describe('isTargetAtTable', () => {
  it('accepts the whole table or a seat below the seat count', () => {
    expect(isTargetAtTable(null, 4)).toBe(true);
    expect(isTargetAtTable(3, 4)).toBe(true);
    expect(isTargetAtTable(4, 4)).toBe(false);
  });
});
