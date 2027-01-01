import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { derivePositionKey } from '@domain/position-key.core';
import { parseCardId } from '@domain/review-event.core';
import {
  buildOpening,
  type NamedMoves,
  readShippedOpenings,
} from '@/openings-lookup/openings.test-utils';
import type { ChoiceStep, TrainingCard } from '@/training/training-card.types';
import { listOpeningCards } from './opening-cards.core';

function getChoiceStep(card: TrainingCard): ChoiceStep {
  const [step] = card.steps;
  if (step.kind !== 'choice') throw new Error('an opening card asks one choice');
  return step;
}

function readRightName(card: TrainingCard): string {
  return getChoiceStep(card).answerId;
}

function listWrongNames(card: TrainingCard): string[] {
  return getChoiceStep(card)
    .choices.map(({ id }) => id)
    .filter((name) => name !== readRightName(card));
}

function getCard(cards: readonly TrainingCard[], name: string): TrainingCard {
  const card = cards.find((candidate) => readRightName(candidate) === name);
  if (card === undefined) throw new Error(`no card asks ${name}`);
  return card;
}

function buildCards(namedMoves: readonly NamedMoves[]): TrainingCard[] {
  return listOpeningCards([buildOpening('Alpha', namedMoves)]);
}

const SMALL_BOOK: readonly NamedMoves[] = [
  ['Alpha: One', 'e4 e5 Nf3 Nc6 Bc4'],
  ['Alpha: Two', 'e4 e5 Nf3 Nc6 Bb5'],
  ['Alpha: Three', 'e4 e5 Nf3 Nf6'],
  ['Alpha: Four', 'e4 e5 f4'],
  ['Alpha: Five', 'd4 d5'],
];

describe('listOpeningCards', () => {
  it('builds the whole card of a line outside the main openings', () => {
    const card = getCard(buildCards(SMALL_BOOK), 'Alpha: One');
    const step = getChoiceStep(card);
    expect({ ...card, steps: [] }).toEqual({
      cardId: 'name:r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R b KQkq -',
      skill: 'openings',
      rating: 1150 + 5 * 15 + 2 * 60 + 6 * 40,
      board: {
        fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3',
        orientation: 'white',
        introMoveUci: 'f1c4',
        arePiecesHidden: false,
        movesFromStartUci: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4'],
      },
      steps: [],
      explanation: {
        kind: 'key',
        key: 'drills.openings.explanation.named-with-parent',
        values: {
          movesEnglish: '1.\u00a0e4 e5 2.\u00a0Nf3 Nc6 3.\u00a0Bc4',
          movesFrench: '1.\u00a0e4 e5 2.\u00a0Cf3 Cc6 3.\u00a0Fc4',
          parent: { en: 'Alpha', fr: 'Alpha' },
        },
      },
      sourceUrl: null,
    });
    expect(card.steps).toHaveLength(1);
    expect({ ...step, choices: [] }).toEqual({
      kind: 'choice',
      prompt: { kind: 'key', key: 'drills.openings.prompt' },
      choices: [],
      answerId: 'Alpha: One',
      feedback: null,
    });
    expect(step.choices).toContainEqual({
      id: 'Alpha: Two',
      label: { kind: 'content', text: { en: 'Alpha: Two', fr: 'Alpha: Two' } },
    });
  });

  it('shows a first move from the starting position', () => {
    const cards = buildCards([...SMALL_BOOK, ['Alpha: Six', 'c4']]);
    expect(getCard(cards, 'Alpha: Six').board).toEqual({
      fen: new Chess().fen(),
      orientation: 'white',
      introMoveUci: 'c2c4',
      arePiecesHidden: false,
      movesFromStartUci: ['c2c4'],
    });
  });

  it('offers the names of the lines that share the most moves, closest first', () => {
    const cards = buildCards(SMALL_BOOK);
    expect(listWrongNames(getCard(cards, 'Alpha: One'))).toEqual([
      'Alpha: Two',
      'Alpha: Three',
      'Alpha: Four',
    ]);
    expect(listWrongNames(getCard(cards, 'Alpha: Five'))).toEqual([
      'Alpha: Four',
      'Alpha: Two',
      'Alpha: One',
    ]);
    expect(listWrongNames(getCard(cards, 'Alpha: Four'))).toEqual([
      'Alpha: Two',
      'Alpha: One',
      'Alpha: Three',
    ]);
  });

  it('never offers a true name of the position, a parent, a child or the same name twice', () => {
    const cards = buildCards([
      ['Alpha: One', 'e4 e5 Nf3 Nc6 Bc4'],
      ['Alpha: One', 'e4 e5 Nf3 Nc6 Bc4 h6'],
      ['Alpha: One Deferred', 'e4 e5 Nf3 Nc6 Bc4 a6'],
      ['Alpha: Knight', 'e4 e5 Nf3'],
      ['Alpha: Two', 'e4 e5 Nf3 Nc6 Bb5'],
      ['Alpha: Two', 'e4 e5 Nf3 Nc6 Bb5 h6'],
      ['Alpha: Three', 'e4 e5 Nf3 Nf6'],
      ['Alpha: Four', 'e4 e5 f4'],
    ]);
    expect(listWrongNames(getCard(cards, 'Alpha: One'))).toEqual([
      'Alpha: Two',
      'Alpha: Three',
      'Alpha: Four',
    ]);
    expect(listWrongNames(getCard(cards, 'Alpha: One Deferred'))).toEqual([
      'Alpha: Two',
      'Alpha: Three',
      'Alpha: Four',
    ]);
  });

  it('never offers a name the right one extends, even when their moves part', () => {
    const cards = buildCards([...SMALL_BOOK, ['Alpha: One Delayed', 'e4 e5 Nf3 Nc6 h3']]);
    expect(listWrongNames(getCard(cards, 'Alpha: One Delayed'))).not.toContain('Alpha: One');
  });

  it('starts with the line that follows when two are as close', () => {
    const cards = buildCards([
      ['Alpha: One', 'e4 a6'],
      ['Alpha: Two', 'e4 b6'],
      ['Alpha: Three', 'e4 c6'],
      ['Alpha: Four', 'e4 d6'],
      ['Alpha: Five', 'e4 e6'],
    ]);
    expect(listWrongNames(getCard(cards, 'Alpha: Three'))).toEqual([
      'Alpha: Four',
      'Alpha: Five',
      'Alpha: Two',
    ]);
  });

  it('compares names of the same depth only, and leaves out a line with too few of them', () => {
    const cards = buildCards([
      ...SMALL_BOOK,
      ['Alpha', 'e4 e5 Nf3'],
      ['Alpha: One, Deep', 'e4 e5 Nf3 Nc6 Bc4 d6'],
      ['Alpha: One, Deep, Deeper', 'e4 e5 Nf3 Nc6 Bc4 h6'],
      ['Alpha: One, Odd', 'e4 e5 Nf3 Nc6 Bc4 a6'],
      ['Alpha: One, Even, Quiet', 'e4 e5 Nf3 Nc6 Bc4 a5'],
      ['Alpha: One, Last', 'e4 e5 Nf3 Nc6 Bc4 g6'],
    ]);
    const names = cards.map(readRightName);
    expect(names).not.toContain('Alpha');
    expect(names).toHaveLength(10);
    expect(listWrongNames(getCard(cards, 'Alpha: One, Even, Quiet')).toSorted()).toEqual([
      'Alpha: One, Deep',
      'Alpha: One, Last',
      'Alpha: One, Odd',
    ]);
  });

  it('writes the move inside a name in the notation of the language', () => {
    const cards = buildCards([...SMALL_BOOK, ['Alpha: with Nf6', 'e4 e5 Nf3 Nc6 Bb5 Nf6']]);
    const labels = getChoiceStep(getCard(cards, 'Alpha: with Nf6')).choices.map(
      ({ label }) => label,
    );
    expect(labels).toContainEqual({
      kind: 'content',
      text: { en: 'Alpha: with Nf6', fr: 'Alpha: with Cf6' },
    });
  });

  it('names the closest parent the book knows', () => {
    const cards = buildCards([
      ['Alpha', 'e4 e5'],
      ['Alpha: One', 'e4 e5 Nf3 Nc6 Bc4'],
      ['Alpha: One, Deep, Deeper', 'e4 e5 Nf3 Nc6 Bc4 h6'],
      ['Alpha: One, Odd', 'e4 e5 Nf3 Nc6 Bc4 a6'],
      ['Alpha: One, Even', 'e4 e5 Nf3 Nc6 Bc4 a5'],
      ['Alpha: One, Last', 'e4 e5 Nf3 Nc6 Bc4 g6'],
    ]);
    expect(getCard(cards, 'Alpha: One, Deep, Deeper').explanation).toMatchObject({
      values: { parent: { en: 'Alpha: One', fr: 'Alpha: One' } },
    });
  });

  it('rates a line higher when it is longer, more precise and rarer, up to a ceiling', () => {
    const waiting = 'Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6 Ng1 Ng8 Nf3 Nf6';
    const cards = buildCards([
      ...SMALL_BOOK,
      ['Alpha: King', 'e4'],
      ['Alpha: One, Odd', `${waiting} a4`],
      ['Alpha: One, Even', `${waiting} b4 h5`],
      ['Alpha: One, Last', `${waiting} c4 h5 h4`],
      ['Alpha: One, Best, Most', `${waiting} d4`],
    ]);
    const rate = (name: string) => getCard(cards, name).rating;
    expect(rate('Alpha: King')).toBe(Math.round(1150 + 15 + 120 + (6 - Math.log2(5)) * 40));
    expect(rate('Alpha: One, Odd')).toBe(1150 + 19 * 15 + 180 + 240);
    expect(rate('Alpha: One, Even')).toBe(1150 + 20 * 15 + 180 + 240);
    expect(rate('Alpha: One, Last')).toBe(1150 + 20 * 15 + 180 + 240);
    expect(rate('Alpha: One, Best, Most')).toBe(1150 + 19 * 15 + 180 + 240);
  });

  it('falls back to the neighbours of a main opening when the book holds few of them', () => {
    const cards = buildCards([
      ['Italian Game', 'e4 e5 Nf3 Nc6 Bc4'],
      ['Ruy Lopez', 'e4 e5 Nf3 Nc6 Bb5'],
      ['Beta', 'e4 e5'],
      ['Gamma', 'e4 d5'],
      ['Delta', 'e4 c5'],
    ]);
    const card = getCard(cards, 'Italian Game');
    expect(card.rating).toBe(800);
    expect(listWrongNames(card)).toEqual(['Ruy Lopez', 'Gamma', 'Delta']);
    expect(getCard(cards, 'Beta').explanation).toMatchObject({
      key: 'drills.openings.explanation.named-with-parent',
      values: { parent: { en: 'Alpha', fr: 'Alpha' } },
    });
  });
});

describe('listOpeningCards on the shipped book', () => {
  it('asks every named position once, under an id the review log accepts', () => {
    const cards = listOpeningCards(readShippedOpenings());
    expect(new Set(cards.map(({ cardId }) => cardId)).size).toBe(2313);
    expect(cards).toHaveLength(2313);
    expect(cards.filter(({ cardId }) => parseCardId(cardId)?.kind !== 'name')).toEqual([]);
    expect(cards.filter((card) => new Set(listWrongNames(card)).size !== 3)).toEqual([]);
    const ratings = cards.map(({ rating }) => rating);
    expect(Math.min(...ratings)).toBe(800);
    expect(Math.max(...ratings)).toBeLessThanOrEqual(1900);
  });

  it('teaches the main openings first, against the ones that look like them', () => {
    const cards = listOpeningCards(readShippedOpenings());
    const [italian, ruyLopez] = cards.toSorted((left, right) => left.rating - right.rating);
    if (italian === undefined || ruyLopez === undefined) throw new Error('no card');
    expect([readRightName(italian), italian.rating]).toEqual(['Italian Game', 800]);
    expect([readRightName(ruyLopez), ruyLopez.rating]).toEqual(['Ruy Lopez', 810]);
    expect(listWrongNames(italian)).toEqual(['Ruy Lopez', 'Scotch Game', 'Four Knights Game']);
    expect(italian.explanation).toEqual({
      kind: 'key',
      key: 'drills.openings.explanation.recognised',
      values: {
        movesEnglish: '1.\u00a0e4 e5 2.\u00a0Nf3 Nc6 3.\u00a0Bc4',
        movesFrench: '1.\u00a0e4 e5 2.\u00a0Cf3 Cc6 3.\u00a0Fc4',
        recognitionEnglish:
          'The white bishop stands on c4 and looks at f7, the weakest square near the black king.',
        recognitionFrench:
          'Le fou blanc est en c4 et regarde f7, la case la plus faible près du roi noir.',
      },
    });
    const advance = getCard(cards, 'French Defense: Advance Variation');
    expect(listWrongNames(advance)).toEqual([
      'French Defense: Exchange Variation',
      'Caro-Kann Defense: Advance Variation',
      "Queen's Gambit Declined: Albin Countergambit",
    ]);
    expect(advance.explanation).toMatchObject({
      key: 'drills.openings.explanation.recognised-with-parent',
      values: { parent: { en: 'French Defense', fr: 'French Defense' } },
    });
  });

  it('sets a line outside the main openings against its neighbours', () => {
    const cards = listOpeningCards(readShippedOpenings());
    expect(listWrongNames(getCard(cards, 'French Defense: Tarrasch Variation'))).toEqual([
      'French Defense: Alapin Gambit',
      'French Defense: Diemer-Duhm Gambit',
      'French Defense: Diemer-Duhm Gambit Accepted',
    ]);
  });

  it('rates a name met again deeper in the book above the main position of that name', () => {
    const caroKanns = listOpeningCards(readShippedOpenings()).filter(
      (card) => readRightName(card) === 'Caro-Kann Defense',
    );
    expect(caroKanns.filter(({ rating }) => rating === 850)).toHaveLength(1);
    expect(caroKanns.filter(({ rating }) => rating > 1190)).toHaveLength(6);
    expect(caroKanns.map(({ explanation }) => explanation)).toContainEqual(
      expect.objectContaining({ key: 'drills.openings.explanation.named' }),
    );
  });

  it('plays the last move of the board into the position of the card', () => {
    const cards = listOpeningCards(readShippedOpenings()).filter((_, index) => index % 40 === 0);
    const misplaced = cards.filter(({ board, cardId }) => {
      const game = new Chess(board?.fen);
      game.move(String(board?.introMoveUci));
      return cardId !== `name:${derivePositionKey(game.fen())}`;
    });
    expect(misplaced).toEqual([]);
    const misled = cards.filter(({ board }) => {
      const movesUci = board?.movesFromStartUci ?? [];
      const before = new Chess();
      for (const uci of movesUci.slice(0, -1)) before.move(uci);
      return before.fen().split(' ')[0] !== board?.fen.split(' ')[0];
    });
    expect(misled).toEqual([]);
  });
});
