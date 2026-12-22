import { describe, expect, it } from 'vitest';
import { buildPatternCards, listWrongPatterns } from './pattern-cards.core';
import { buildOrderedChoices } from './written-choice.core';
import type { PatternEntry, PatternPosition } from './written-content.types';

const FEN = '4k3/8/8/8/3P4/8/8/4K3 w - - 0 1';

function buildPosition(overrides: Partial<PatternPosition> = {}): PatternPosition {
  return { id: 'one', fen: FEN, orientation: 'black', ...overrides };
}

function buildPattern(id: string, positions: PatternPosition[] = []): PatternEntry {
  return {
    id,
    rating: 1400,
    name: { en: `${id} name`, fr: `${id} nom` },
    idea: { en: `${id} idea.`, fr: `${id} principe.` },
    plansForReader: { en: `${id} plans.`, fr: `${id} projets.` },
    positions,
  };
}

function buildPatterns(): PatternEntry[] {
  return [
    buildPattern('isolated', [buildPosition(), buildPosition({ id: 'two', orientation: 'white' })]),
    ...['hedgehog', 'stonewall', 'carlsbad', 'outpost', 'open-file'].map((id) => buildPattern(id)),
  ];
}

// @FollowsBlueprint test-pure-unit
describe('listWrongPatterns', () => {
  it('offers three other names, in an order that depends on the position', () => {
    const patterns = buildPatterns();
    const isolated = buildPattern('isolated');
    const namesOf = (position: PatternPosition) =>
      listWrongPatterns(isolated, position, patterns).map((pattern) => pattern.id);
    expect(namesOf(buildPosition())).toEqual(['open-file', 'stonewall', 'hedgehog']);
    expect(namesOf(buildPosition({ id: 'two' }))).toEqual(['hedgehog', 'stonewall', 'carlsbad']);
  });

  it('never offers a name that is also true of the position', () => {
    const wrongPatterns = listWrongPatterns(
      buildPattern('isolated'),
      buildPosition({ alsoShows: ['hedgehog', 'outpost'] }),
      buildPatterns(),
    );
    expect(wrongPatterns.map((pattern) => pattern.id).toSorted()).toEqual([
      'carlsbad',
      'open-file',
      'stonewall',
    ]);
  });
});

describe('buildPatternCards', () => {
  it('asks one card for each position, then gives the idea and the plans', () => {
    const cards = buildPatternCards(buildPatterns());
    expect(cards.map((card) => card.cardId)).toEqual([
      'pattern:isolated-one',
      'pattern:isolated-two',
    ]);
    expect(cards[0]).toEqual({
      cardId: 'pattern:isolated-one',
      skill: 'patterns',
      rating: 1400,
      board: { fen: FEN, orientation: 'black', introMoveUci: null, arePiecesHidden: false },
      steps: [
        {
          kind: 'choice',
          prompt: { kind: 'key', key: 'written.pattern.question' },
          choices: buildOrderedChoices(
            ['isolated', 'open-file', 'stonewall', 'hedgehog'].map((id) => ({
              id,
              text: { en: `${id} name`, fr: `${id} nom` },
            })),
            'names-isolated-one',
          ),
          answerId: 'isolated',
          feedback: null,
        },
      ],
      explanation: {
        kind: 'content',
        text: { en: 'isolated idea. isolated plans.', fr: 'isolated principe. isolated projets.' },
      },
      sourceUrl: null,
    });
  });
});
