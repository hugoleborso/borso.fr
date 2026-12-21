import { describe, expect, it } from 'vitest';
import { cutHistoryPage, readHistoryCursor, writeHistoryCursor } from './history-cursor.core';

const CURSOR = { claimedAt: new Date('2026-12-20T21:10:00.000Z'), gameCode: 'ABCDE' };

function encode(text: string): string {
  return Buffer.from(text).toString('base64url');
}

// @FollowsBlueprint test-pure-unit
describe('the cursor of a history page', () => {
  it('reads back the seat it was written from', () => {
    expect(readHistoryCursor(writeHistoryCursor(CURSOR))).toStrictEqual(CURSOR);
  });

  it('is opaque text a link can carry', () => {
    expect(writeHistoryCursor(CURSOR)).toMatch(/^[\w-]+$/u);
  });

  it('refuses a cursor without its separator', () => {
    expect(readHistoryCursor(encode('2026-12-20T21:10:00.000Z'))).toBeNull();
    expect(readHistoryCursor('')).toBeNull();
  });

  it('refuses a cursor whose date does not parse', () => {
    expect(readHistoryCursor(encode('yesterday~ABCDE'))).toBeNull();
  });

  it('refuses a cursor without a game code', () => {
    expect(readHistoryCursor(encode('2026-12-20T21:10:00.000Z~'))).toBeNull();
  });

  it('keeps a separator that sits inside the code', () => {
    expect(readHistoryCursor(encode('2026-12-20T21:10:00.000Z~AB~CD'))?.gameCode).toBe('AB~CD');
  });
});

describe('one page of a history', () => {
  const seats = ['E', 'D', 'C', 'B'].map((gameCode, index) => ({
    gameCode,
    claimedAt: new Date(Date.UTC(2026, 11, 20 - index)),
  }));

  it('keeps the page size and points the next page after its last seat', () => {
    const cut = cutHistoryPage(seats, 3);
    expect(cut.page.map((seat) => seat.gameCode)).toStrictEqual(['E', 'D', 'C']);
    expect(cut.next === null ? null : readHistoryCursor(cut.next)).toStrictEqual({
      gameCode: 'C',
      claimedAt: new Date(Date.UTC(2026, 11, 18)),
    });
  });

  it('has no next page when the read found no seat beyond the page', () => {
    expect(cutHistoryPage(seats, 4).next).toBeNull();
    expect(cutHistoryPage([], 3)).toStrictEqual({ page: [], next: null });
  });
});
