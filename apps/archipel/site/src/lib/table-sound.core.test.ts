import type { TradeOffer } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import { describe, expect, it } from 'vitest';
import { makeFixtureView } from './game-cache.test-utils';
import { selectActiveSeat } from './game-screen.core';
import { listTableSounds, scheduleTones } from './table-sound.core';

const ACTIVE = selectActiveSeat(makeFixtureView()) ?? 0;
const OTHER = ACTIVE === 0 ? 1 : 0;
const WAITING = makeFixtureView({}, { kind: 'seat', seat: OTHER });
const SPECTATING = makeFixtureView({}, { kind: 'spectator' });
const MINE = makeFixtureView({}, { kind: 'seat', seat: ACTIVE });
const BEFORE_MINE: SeatView = {
  ...MINE,
  setup: MINE.setup === null ? null : { ...MINE.setup, order: MINE.setup.order.map(() => OTHER) },
};
const NO_CARDS = { wood: 0, brick: 0, wheat: 0, wool: 0, ore: 0 };

function offerTo(id: number, recipients: TradeOffer['recipients']): TradeOffer {
  return {
    id,
    from: ACTIVE,
    give: { ...NO_CARDS, wood: 1 },
    receive: { ...NO_CARDS, ore: 1 },
    recipients,
    answers: [],
    expiresAt: null,
  };
}

function withRoll(view: SeatView): SeatView {
  return {
    ...view,
    diceHistory: [
      ...view.diceHistory,
      { revision: view.revision + 1, dice: [2, 5], eventDie: null, roller: ACTIVE },
    ],
  };
}

function round(seconds: number): number {
  return Number(seconds.toFixed(2));
}

// @FollowsBlueprint test-pure-unit
describe('listTableSounds', () => {
  it('stays silent on the first view and on a view that changed nothing it sounds for', () => {
    expect(listTableSounds(undefined, WAITING)).toStrictEqual([]);
    expect(listTableSounds(WAITING, undefined)).toStrictEqual([]);
    expect(listTableSounds(WAITING, WAITING)).toStrictEqual([]);
  });

  it('sounds the dice for every new roll, the viewer a spectator or a seat', () => {
    expect(listTableSounds(SPECTATING, withRoll(SPECTATING))).toStrictEqual(['dice']);
    expect(listTableSounds(withRoll(WAITING), WAITING)).toStrictEqual([]);
  });

  it('sounds an offer once, when it reaches the viewer for the first time', () => {
    const offered = { ...WAITING, trades: [offerTo(4, [OTHER])] };
    expect(listTableSounds(WAITING, offered)).toStrictEqual(['offer']);
    expect(listTableSounds(offered, offered)).toStrictEqual([]);
    const offeredToAll = { ...WAITING, trades: [offerTo(8, [ACTIVE, OTHER])] };
    expect(listTableSounds(WAITING, offeredToAll)).toStrictEqual(['offer']);
    expect(listTableSounds(WAITING, { ...WAITING, trades: [offerTo(5, [ACTIVE])] })).toStrictEqual(
      [],
    );
    expect(
      listTableSounds(offered, { ...offered, trades: [offerTo(4, [OTHER]), offerTo(6, [OTHER])] }),
    ).toStrictEqual(['offer']);
  });

  it('sounds the turn once it passes to the viewer', () => {
    expect(listTableSounds(BEFORE_MINE, MINE)).toStrictEqual(['turn']);
  });

  it('sounds the win of the viewer once, and not a win of another seat or for a spectator', () => {
    expect(listTableSounds(WAITING, { ...WAITING, winner: OTHER })).toStrictEqual(['win']);
    expect(
      listTableSounds({ ...WAITING, winner: OTHER }, { ...WAITING, winner: OTHER }),
    ).toStrictEqual([]);
    expect(listTableSounds(WAITING, { ...WAITING, winner: ACTIVE })).toStrictEqual([]);
    expect(listTableSounds(SPECTATING, SPECTATING)).toStrictEqual([]);
  });

  it('lists several sounds in the order dice, offer, turn, win', () => {
    const after = { ...withRoll(MINE), trades: [offerTo(7, [ACTIVE])], winner: ACTIVE };
    expect(listTableSounds(BEFORE_MINE, after)).toStrictEqual(['dice', 'offer', 'turn', 'win']);
  });
});

describe('scheduleTones', () => {
  it('plays the notes of each sound back to back from the given time', () => {
    const tones = scheduleTones(['dice', 'turn'], 2);
    expect(tones.map(({ frequency, wave }) => [frequency, wave])).toStrictEqual([
      [196, 'triangle'],
      [247, 'triangle'],
      [660, 'sine'],
      [880, 'sine'],
    ]);
    expect(tones.map(({ startsAt, endsAt }) => [startsAt, endsAt].map(round))).toStrictEqual([
      [2, 2.06],
      [2.06, 2.12],
      [2.12, 2.24],
      [2.24, 2.42],
    ]);
  });

  it('gives the offer and the win their own notes', () => {
    expect(
      scheduleTones(['offer', 'win'], 0).map(({ frequency, startsAt, endsAt }) => [
        frequency,
        round(startsAt),
        round(endsAt),
      ]),
    ).toStrictEqual([
      [784, 0, 0.1],
      [659, 0.1, 0.24],
      [523, 0.24, 0.38],
      [659, 0.38, 0.52],
      [784, 0.52, 0.66],
      [1047, 0.66, 0.96],
    ]);
    expect(scheduleTones(['win'], 0).every((tone) => tone.wave === 'sine')).toBe(true);
    expect(scheduleTones([], 3)).toStrictEqual([]);
  });
});
