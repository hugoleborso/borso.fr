import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { DicePair, DieFace } from '@domain/dice.types';
import { DIE_FACES, EVERY_DICE_PAIR } from '@domain/rules/dice.core';
import { describe, expect, it } from 'vitest';
import {
  findPickedPlay,
  listDieChoices,
  listSeatChoices,
  listTrackChoices,
  readPickedDice,
  readPickedSeat,
  readPickedTrack,
} from './progress-picks.core';

const DOUBLE_WHEAT: ProgressCardPlay = { kind: 'double-wheat' };

const EVERY_DICE: readonly ProgressCardPlay[] = DIE_FACES.flatMap((first) =>
  DIE_FACES.map((second): ProgressCardPlay => ({ kind: 'choose-dice', dice: [first, second] })),
);

// @FollowsBlueprint test-pure-unit
describe('the choices a progress card play carries', () => {
  it('reads the dice, the track and the seat a play names, and nothing for another card', () => {
    expect(readPickedDice({ kind: 'choose-dice', dice: [6, 1] })).toStrictEqual([6, 1]);
    expect(readPickedTrack({ kind: 'cheaper-improvement', track: 'science' })).toBe('science');
    const victims: readonly ProgressCardPlay[] = [
      { kind: 'take-from-leader', victim: 1 },
      { kind: 'desert-defender', victim: 2 },
      { kind: 'spy', victim: 3 },
    ];
    expect(victims.map(readPickedSeat)).toStrictEqual([1, 2, 3]);
    expect([
      readPickedDice(DOUBLE_WHEAT),
      readPickedTrack(DOUBLE_WHEAT),
      readPickedSeat(DOUBLE_WHEAT),
    ]).toStrictEqual([null, null, null]);
  });
});

describe('listDieChoices', () => {
  it('offers two rows of six faces, each pressing one die of the pair', () => {
    const rows = listDieChoices(EVERY_DICE, null);
    expect(rows.map((row) => row.map((die) => [die.index, die.value]))).toStrictEqual(
      [0, 1].map((index) => DIE_FACES.map((value) => [index, value])),
    );
    expect(rows.flat().some((die) => die.isPicked)).toBe(false);
    expect(rows[0]?.[2]?.play).toStrictEqual({ kind: 'choose-dice', dice: [3, 3] });
    expect(rows[1]?.[4]?.play).toStrictEqual({ kind: 'choose-dice', dice: [5, 5] });
  });

  it('keeps the other die when one is pressed, and marks the faces picked', () => {
    const picked: ProgressCardPlay = { kind: 'choose-dice', dice: [2, 6] };
    const rows = listDieChoices(EVERY_DICE, picked);
    expect(rows.map((row) => row.filter((die) => die.isPicked).map((die) => die.value))).toEqual([
      [2],
      [6],
    ]);
    expect(rows[0]?.[0]?.play).toStrictEqual({ kind: 'choose-dice', dice: [1, 6] });
    expect(rows[1]?.[0]?.play).toStrictEqual({ kind: 'choose-dice', dice: [2, 1] });
    expect(listDieChoices([], picked)[0]?.[0]?.play).toBeNull();
    expect(listDieChoices([DOUBLE_WHEAT, ...EVERY_DICE], DOUBLE_WHEAT)[0]?.[3]?.play).toStrictEqual(
      {
        kind: 'choose-dice',
        dice: [4, 4],
      },
    );
  });
});

function pressDie(
  plays: readonly ProgressCardPlay[],
  picked: ProgressCardPlay | null,
  index: 0 | 1,
  value: DieFace,
) {
  return listDieChoices(plays, picked)[index]?.find((die) => die.value === value)?.play ?? null;
}

describe('listDieChoices with balanced dice', () => {
  const makePlays = (pairs: readonly DicePair[]): ProgressCardPlay[] =>
    pairs.map((dice) => ({ kind: 'choose-dice', dice }));
  const decks: readonly (readonly [string, readonly DicePair[]])[] = [
    ['every pair', EVERY_DICE_PAIR],
    ['no double', EVERY_DICE_PAIR.filter(([red, yellow]) => red !== yellow)],
    [
      'three pairs',
      [
        [1, 1],
        [2, 5],
        [3, 4],
      ],
    ],
    [
      'pairs that share no die',
      [
        [6, 1],
        [1, 6],
      ],
    ],
  ];

  it.each(decks)(
    'reaches each pair left with one press a die, red or yellow first, from any pick: %s',
    (_, deck) => {
      const plays = makePlays(deck);
      for (const start of [null, ...plays]) {
        for (const [red, yellow] of deck) {
          const wanted = { kind: 'choose-dice', dice: [red, yellow] };
          const redFirst = pressDie(plays, pressDie(plays, start, 0, red), 1, yellow);
          const yellowFirst = pressDie(plays, pressDie(plays, start, 1, yellow), 0, red);
          expect([redFirst, yellowFirst]).toStrictEqual([wanted, wanted]);
        }
      }
    },
  );

  it('leaves without a play each value no pair left holds, and only those', () => {
    const rows = listDieChoices(
      makePlays([
        [1, 1],
        [2, 5],
        [3, 4],
      ]),
      { kind: 'choose-dice', dice: [1, 1] },
    );
    expect(
      rows.map((row) => row.filter((die) => die.play === null).map((die) => die.value)),
    ).toStrictEqual([
      [4, 5, 6],
      [2, 3, 6],
    ]);
  });
});

describe('listTrackChoices and listSeatChoices', () => {
  it('lists each track or seat a play offers, the picked one marked', () => {
    const tracks: readonly ProgressCardPlay[] = [
      { kind: 'cheaper-improvement', track: 'science' },
      { kind: 'cheaper-improvement', track: 'politics' },
      DOUBLE_WHEAT,
    ];
    expect(listTrackChoices(tracks, tracks[1] ?? null)).toStrictEqual([
      { track: 'science', isPicked: false, play: tracks[0] },
      { track: 'politics', isPicked: true, play: tracks[1] },
    ]);
    const seats: readonly ProgressCardPlay[] = [
      { kind: 'spy', victim: 1 },
      { kind: 'spy', victim: 3 },
      DOUBLE_WHEAT,
    ];
    expect(listSeatChoices(seats, seats[0] ?? null)).toStrictEqual([
      { seat: 1, isPicked: true, play: seats[0] },
      { seat: 3, isPicked: false, play: seats[1] },
    ]);
  });

  it('finds the picked play again among the plays of a new view, and nothing once it is gone', () => {
    const plays: readonly ProgressCardPlay[] = [
      { kind: 'spy', victim: 1 },
      { kind: 'spy', victim: 2 },
    ];
    expect(findPickedPlay(plays, { kind: 'spy', victim: 2 })).toBe(plays[1]);
    expect(findPickedPlay(plays, { kind: 'spy', victim: 3 })).toBeNull();
    expect(findPickedPlay(plays, null)).toBeNull();
  });
});
