import type { RushState } from '@domain/rush/rush.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { buildFixtureView } from '@site/components/organisms/board-fixtures.core';
import { describe, expect, it } from 'vitest';
import { makeFixtureCache, makeFixtureView } from './game-cache.test-utils';
import { projectPanels } from './game-screen.core';
import {
  isClockAmongSeats,
  isNamedLook,
  isRowCompact,
  isRowCrowded,
  isRowSpare,
  listStripSeats,
  selectCountsRoom,
  selectSeatLook,
  type StripSeat,
  findDetailedSeat,
  selectDiscRoom,
} from './seat-strip.core';

const RUSH: RushState = {
  interval: 3,
  clock: { kind: 'running', nextRollAt: '2026-12-21T10:00:00.000Z' },
  votedDone: [],
  nextBlockerMover: 0,
};

const PLAYED = { phase: 'main', setup: null } as const;
const RUSHING = { phase: 'rush-live', setup: null, turn: null, rush: RUSH } as const;

function listSeats(view: SeatView) {
  return listStripSeats(view, projectPanels(makeFixtureCache({ view })));
}

// @FollowsBlueprint test-pure-unit
describe('listStripSeats', () => {
  it('keeps every seat in its order, the own one included, and opens the one that plays', () => {
    const turn = { seat: 2, number: 3, hasRolled: true, buildWindow: null } as const;
    const seats = listSeats(makeFixtureView({ ...PLAYED, turn }));
    expect(seats.map(({ panel, isOwn, isOpen }) => [panel.seat, isOwn, isOpen])).toEqual([
      [0, true, false],
      [1, false, false],
      [2, false, true],
      [3, false, false],
    ]);
  });

  it('opens no seat in a rush, where everyone plays, nor once the game is over', () => {
    const turn = { seat: 1, number: 3, hasRolled: true, buildWindow: null } as const;
    for (const change of [RUSHING, { ...PLAYED, phase: 'finished', turn } as const])
      expect(listSeats(makeFixtureView(change)).some((seat) => seat.isOpen)).toBe(false);
  });

  it('owns no seat for a spectator', () => {
    const spectated = makeFixtureView({}, { kind: 'spectator' });
    expect(listSeats(spectated).some((seat) => seat.isOwn)).toBe(false);
  });
});

const [PANEL] = projectPanels(makeFixtureCache());

function makeSeat(change: Partial<StripSeat> = {}): StripSeat {
  if (PANEL === undefined) throw new Error('no panel');
  return { panel: PANEL, isOwn: false, isOpen: false, ...change };
}

describe('selectSeatLook', () => {
  const PHONE = { isWide: false, isRush: false, seatCount: 4 } as const;

  it.each([
    [{ ...PHONE, isWide: true, isRush: true, seatCount: 6 }, 'line', 'line', 'line'],
    [PHONE, 'beside', 'open', 'open'],
    [{ ...PHONE, seatCount: 5 }, 'below', 'open', 'open'],
    [{ ...PHONE, seatCount: 6 }, 'below', 'open-over-name', 'open'],
    [{ ...PHONE, isRush: true, seatCount: 3 }, 'below', 'open', 'open'],
  ] as const)(
    'draws in %o a closed seat %s, an open one %s and the own open one %s',
    (shape, closed, open, own) => {
      expect(selectSeatLook(makeSeat(), 'Zoé', shape)).toBe(closed);
      expect(selectSeatLook(makeSeat({ isOpen: true }), 'Zoé', shape)).toBe(open);
      expect(selectSeatLook(makeSeat({ isOpen: true, isOwn: true }), 'Zoé', shape)).toBe(own);
    },
  );

  it.each([
    ['WWWWWW', 4, 'open'],
    ['WWWWWW.', 4, 'open-over-name'],
    ['WWWWWW.', 5, 'open-over-name'],
    ['WWWWWW.', 3, 'open'],
  ] as const)('opens %s over its name only when a row of %i has no room beside', (...row) => {
    const [name, seatCount, look] = row;
    const seat = makeSeat({ isOpen: true });
    expect(selectSeatLook(seat, name, { ...PHONE, seatCount })).toBe(look);
    expect(selectSeatLook(makeSeat(), name, { ...PHONE, seatCount: 4 })).toBe('beside');
  });

  it('names the open seat and every line of a wide table, never a closed seat', () => {
    const looks = ['line', 'open', 'open-over-name', 'beside', 'below'] as const;
    expect(looks.filter(isNamedLook)).toEqual(['line', 'open', 'open-over-name']);
  });
});

describe('the room of a row', () => {
  it('crowds the row from five seats', () => {
    expect([4, 5, 6].map(isRowCrowded)).toEqual([false, true, true]);
  });

  it('leaves room to spare while no seat is open and no clock ends the row', () => {
    const closed = [makeSeat(), makeSeat()];
    expect(isRowSpare(closed, null)).toBe(true);
    expect(isRowSpare(closed, { deadline: null })).toBe(false);
    expect(isRowSpare([...closed, makeSeat({ isOpen: true })], null)).toBe(false);
  });

  it('tightens the lines of a wide table from six seats, or in a cities game', () => {
    const { seats } = makeFixtureView();
    const [first] = seats;
    if (first === undefined) throw new Error('no seat');
    const { cities } = buildFixtureView('cities', 'midgame');
    const five = [...seats, first];
    expect(isRowCompact({ seats: five, cities: null })).toBe(false);
    expect(isRowCompact({ seats: [...five, first], cities: null })).toBe(true);
    expect(isRowCompact({ seats, cities })).toBe(true);
  });
});

describe('selectCountsRoom', () => {
  it.each([
    [4, 8, true, 'medium', 'min(16px, (100cqw - 27.2px) / 0.65)', 'room', false],
    [9, 9, true, 'medium', 'min(16px, (100cqw - 27.2px) / 0.6)', 'room', false],
    [9, 10, true, 'medium', 'min(16px, (100cqw - 25.65px) / 0.6)', 'packed', true],
    [4, 40, true, 'medium', 'min(16px, (100cqw - 27.85px) / 0.65)', 'packed', true],
    [10, 9, true, 'small', 'min(14px, (100cqw - 19.6px) / 1.15)', 'packed', true],
    [20, 40, true, 'small', 'min(14px, (100cqw - 27.85px) / 1.25)', 'packed', true],
    [4, 40, false, 'large', 'min(18px, (100cqw - 38.2px) / 0.65)', 'tight', false],
    [10, 9, false, 'large', 'min(18px, (100cqw - 32.2px) / 1.15)', 'room', false],
    [10, 10, false, 'large', 'min(18px, (100cqw - 25.65px) / 1.15)', 'packed', true],
    [20, 40, false, 'large', 'min(18px, (100cqw - 27.85px) / 1.25)', 'packed', true],
  ] as const)(
    'gives the %i points under a face what %i cards leave of the tile, crowded: %s',
    (points, handCount, isCrowded, size, pointsFont, cards, isPacked) => {
      const room = selectCountsRoom([{ points, handCount }], 'below', isCrowded);
      expect(room).toEqual({ points: size, pointsFont, cards, isPacked });
    },
  );

  it.each([
    [10, 9, 'beside', false, { points: 'large', cards: 'room', isPacked: false }],
    [10, 12, 'beside', false, { points: 'large', cards: 'tight', isPacked: false }],
    [10, 20, 'beside', false, { points: 'large', cards: 'tight', isPacked: false }],
    [10, 40, 'beside', false, { points: 'large', cards: 'packed', isPacked: false }],
    [9, 9, 'open', true, { points: 'large', cards: 'room', isPacked: false }],
    [9, 10, 'open', true, { points: 'large', cards: 'packed', isPacked: true }],
    [10, 9, 'open', true, { points: 'large', cards: 'room', isPacked: true }],
    [10, 10, 'open', true, { points: 'large', cards: 'packed', isPacked: true }],
    [10, 10, 'open-over-name', true, { points: 'large', cards: 'packed', isPacked: true }],
    [10, 10, 'open', false, { points: 'large', cards: 'tight', isPacked: false }],
    [10, 10, 'line', true, { points: 'line', cards: 'line', isPacked: false }],
  ] as const)(
    'gives %i points and %i cards their room %s, crowded: %s',
    (points, handCount, look, isCrowded, room) => {
      const row = [{ points, handCount }];
      expect(selectCountsRoom(row, look, isCrowded)).toEqual({ ...room, pointsFont: null });
    },
  );
});

function rowOf(...counts: readonly (readonly [number, number])[]) {
  return counts.map(([points, handCount]) => ({ points, handCount }));
}

describe('the room a row of closed seats shares', () => {
  it.each([
    [rowOf([4, 3], [10, 9]), true, 'small', 'packed', true],
    [rowOf([4, 3], [6, 12]), true, 'medium', 'packed', true],
    [rowOf([4, 3], [7, 5]), true, 'medium', 'room', false],
    [rowOf([4, 3], [10, 9]), false, 'large', 'room', false],
    [rowOf([4, 3], [6, 12], [7, 5]), false, 'large', 'tight', false],
    [rowOf([4, 3], [11, 12]), false, 'large', 'packed', true],
  ] as const)(
    'gives every seat of %j under its face the layout of the widest, crowded: %s',
    (row, isCrowded, points, cards, isPacked) => {
      const room = selectCountsRoom(row, 'below', isCrowded);
      expect(room).toMatchObject({ points, cards, isPacked });
      expect(selectCountsRoom(row.toReversed(), 'below', isCrowded)).toMatchObject({
        points,
        cards,
        isPacked,
      });
    },
  );

  it('draws the points at the size that fits each of its seats, and names equal rooms once', () => {
    const row = rowOf([4, 40], [10, 9], [4, 40]);
    expect(selectCountsRoom(row, 'below', true).pointsFont).toBe(
      'min(14px, (100cqw - 27.85px) / 0.65, (100cqw - 19.6px) / 1.15)',
    );
  });

  it('packs an open seat as soon as one of its counts takes two digits', () => {
    expect(selectCountsRoom(rowOf([4, 3], [10, 9]), 'open', true).isPacked).toBe(true);
  });

  it.each([
    [rowOf([4, 3], [7, 5]), 'room'],
    [rowOf([4, 3], [11, 12]), 'tight'],
    [rowOf([4, 40], [11, 12], [4, 3]), 'packed'],
  ] as const)('gives the cards of %j beside the faces one size, %s', (row, cards) => {
    expect(selectCountsRoom(row, 'beside', false).cards).toBe(cards);
  });
});

describe('isClockAmongSeats', () => {
  const rushing = (change: Partial<SeatView> = {}) => makeFixtureView({ ...RUSHING, ...change });

  it('puts the clock everyone shares at the end of the row, on a phone in a rush', () => {
    expect(isClockAmongSeats(rushing(), false)).toBe(true);
  });

  it.each([
    ['on a wide table', rushing(), true],
    ['out of a rush', makeFixtureView(), false],
    ['once the rush is over', rushing({ phase: 'finished' }), false],
    ['for a spectator', makeFixtureView(RUSHING, { kind: 'spectator' }), false],
  ] as const)('leaves it out of the row %s', (_case, view, isWide) => {
    expect(isClockAmongSeats(view, isWide)).toBe(false);
  });
});

describe('selectDiscRoom', () => {
  it('draws a named seat at its full size, whatever the row', () => {
    expect(selectDiscRoom('open', { isPacked: true }, true)).toBe('roomy');
  });

  it('shrinks a closed seat with the row, a packed one most', () => {
    expect(selectDiscRoom('beside', { isPacked: false }, false)).toBe('roomy');
    expect(selectDiscRoom('beside', { isPacked: false }, true)).toBe('crowded');
    expect(selectDiscRoom('below', { isPacked: true }, false)).toBe('packed');
    expect(selectDiscRoom('below', { isPacked: true }, true)).toBe('packed');
  });
});

describe('findDetailedSeat', () => {
  it('finds the seat whose details are open, never the own one', () => {
    const other = makeSeat();
    const { seat } = other.panel;
    expect(findDetailedSeat([other], seat)).toBe(other);
    expect(findDetailedSeat([makeSeat({ isOwn: true })], seat)).toBeNull();
    expect(findDetailedSeat([other], null)).toBeNull();
  });
});
