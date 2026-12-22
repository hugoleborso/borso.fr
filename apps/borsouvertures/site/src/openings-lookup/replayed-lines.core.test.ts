import { describe, expect, it } from 'vitest';
import { buildOpening } from './openings.test-utils';
import { formatReplayFen } from './position-replay.core';
import { countSharedPlies, listReplayedLines } from './replayed-lines.core';

describe('countSharedPlies', () => {
  it('counts the moves two lines share before they part', () => {
    expect(countSharedPlies(['e2e4', 'e7e5', 'g1f3'], ['e2e4', 'e7e5', 'f2f4'])).toBe(2);
  });

  it('counts every move of a line the other one continues', () => {
    expect(countSharedPlies(['e2e4', 'e7e5'], ['e2e4', 'e7e5', 'f2f4'])).toBe(2);
  });
});

describe('listReplayedLines', () => {
  const openings = [
    buildOpening('Ruy Lopez', [['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5']]),
    buildOpening('Italian Game', [
      ['Italian Game: Giuoco Piano', 'e4 e5 Nf3 Nc6 Bc4 Bc5'],
      ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'],
    ]),
    buildOpening('English Opening', [['English Opening', 'c4']]),
  ];

  it('sorts the lines so that the ones that share moves are neighbours', () => {
    expect(
      listReplayedLines(openings).map(({ openingId, openingName, line, movesText }) => [
        openingId,
        openingName,
        line.name,
        movesText,
      ]),
    ).toEqual([
      ['english-opening', 'English Opening', 'English Opening', 'c2c4'],
      ['ruy-lopez', 'Ruy Lopez', 'Ruy Lopez', 'e2e4 e7e5 g1f3 b8c6 f1b5'],
      ['italian-game', 'Italian Game', 'Italian Game', 'e2e4 e7e5 g1f3 b8c6 f1c4'],
      [
        'italian-game',
        'Italian Game',
        'Italian Game: Giuoco Piano',
        'e2e4 e7e5 g1f3 b8c6 f1c4 f8c5',
      ],
    ]);
  });

  it('keeps two lines with the same moves in the order of the book', () => {
    const twins = [
      buildOpening('Second Name', [['Second Name', 'e4']]),
      buildOpening('First Name', [['First Name', 'e4']]),
    ];
    expect(listReplayedLines(twins).map(({ line }) => line.name)).toEqual([
      'Second Name',
      'First Name',
    ]);
  });

  it('ends every line on its own position', () => {
    expect(
      listReplayedLines(openings).map(({ lastPly }) => [
        lastPly.positionKey,
        formatReplayFen(lastPly.position),
      ]),
    ).toEqual([
      [
        'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq -',
        'rnbqkbnr/pppppppp/8/8/2P5/8/PP1PPPPP/RNBQKBNR b KQkq - 0 1',
      ],
      [
        'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq -',
        'r1bqkbnr/pppp1ppp/2n5/1B2p3/4P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
      ],
      [
        'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -',
        'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq - 3 3',
      ],
      [
        'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq -',
        'r1bqk1nr/pppp1ppp/2n5/2b1p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 4 4',
      ],
    ]);
  });

  it('shares the plies two lines have in common', () => {
    const [english, ruyLopez, italian, giuocoPiano] = listReplayedLines(openings);
    expect(giuocoPiano?.lastPly.previous).toBe(italian?.lastPly);
    expect(italian?.lastPly.previous).toBe(ruyLopez?.lastPly.previous);
    expect(english?.lastPly.previous?.previous).toBeNull();
  });
});
