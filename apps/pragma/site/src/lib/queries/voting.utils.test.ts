import { describe, expect, it } from 'vitest';
import { buildVoteBoard, readMemberPoints, selectClosingProposal } from './voting.utils';

const VOTING = { status: 'voting', targetSongCount: 2 } as const;

function vote(memberId: string, songId: string, points: number, updatedAt = '2026-12-01') {
  return { setlistId: 'set-1', memberId, songId, points, updatedAt };
}

// @FollowsBlueprint test-pure-unit
describe('buildVoteBoard', () => {
  it('ranks the songs of every member, and counts the budget of one', () => {
    const board = buildVoteBoard(
      VOTING,
      [
        vote('ada', 'song-a', 2, '2026-12-01T10:00:00.000Z'),
        vote('bo', 'song-b', 3, '2026-12-05T10:00:00.000Z'),
        vote('ada', 'song-b', 1, '2026-12-02T10:00:00.000Z'),
      ],
      'ada',
    );
    expect(board).toMatchObject({
      status: 'voting',
      targetSongCount: 2,
      budget: { total: 6, spent: 3, remaining: 3 },
      lastScoredAt: '2026-12-02T10:00:00.000Z',
    });
    expect(board.tallies.map(({ songId, points }) => [songId, points])).toEqual([
      ['song-b', 4],
      ['song-a', 2],
    ]);
    expect(readMemberPoints(board, 'ada', 'song-b')).toBe(1);
    expect(readMemberPoints(board, 'ada', 'song-c')).toBe(0);
  });

  it('dates the last score of the member by the latest of theirs', () => {
    const votes = [
      vote('ada', 'song-a', 1, '2026-12-02T10:00:00.000Z'),
      vote('ada', 'song-b', 1, '2026-12-03T10:00:00.000Z'),
      vote('ada', 'song-c', 1, '2026-12-01T10:00:00.000Z'),
    ];
    expect(buildVoteBoard(VOTING, votes, 'ada').lastScoredAt).toBe('2026-12-03T10:00:00.000Z');
  });

  it('forgets a score taken back to zero, as the server does', () => {
    const board = buildVoteBoard(VOTING, [vote('ada', 'song-a', 0)], 'ada');
    expect(board).toMatchObject({ tallies: [], lastScoredAt: null, budget: { spent: 0 } });
  });

  it('aims at the usual number of songs when the setlist names none', () => {
    const board = buildVoteBoard({ status: 'locked', targetSongCount: null }, [], 'ada');
    expect(board).toMatchObject({ status: 'locked', targetSongCount: 15 });
  });
});

describe('selectClosingProposal', () => {
  it('proposes nothing before the board is read, nor before the first vote', () => {
    expect(selectClosingProposal(undefined)).toBeUndefined();
    expect(selectClosingProposal(buildVoteBoard(VOTING, [], 'ada'))).toBeUndefined();
  });

  it('proposes the songs with votes', () => {
    const board = buildVoteBoard(VOTING, [vote('ada', 'song-a', 2)], 'ada');
    expect(selectClosingProposal(board)).toBeDefined();
  });
});
