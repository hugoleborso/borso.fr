import { describe, expect, it } from 'vitest';
import { buildEndgameLessonCard } from './endgame-lesson-cards.core';
import { buildOrderedChoices } from './written-choice.core';
import type { EndgameMoveEntry } from './written-content.types';

const FEN = '4k3/8/4K3/4P3/8/8/8/8 w - - 0 1';

function buildBase() {
  return {
    id: 'opposition',
    fen: FEN,
    orientation: 'white' as const,
    rating: 1200,
    question: { en: 'Who wins?', fr: 'Qui gagne ?' },
    rule: { en: 'Keep the opposition.', fr: "Garde l'opposition." },
  };
}

function buildMoveLesson(acceptedFirstMovesUci?: string[]): EndgameMoveEntry {
  return {
    ...buildBase(),
    kind: 'move',
    solutionUci: ['e6d6', 'e8d8', 'e5e6'],
    ...(acceptedFirstMovesUci === undefined ? {} : { acceptedFirstMovesUci }),
  };
}

// @FollowsBlueprint test-pure-unit
describe('buildEndgameLessonCard', () => {
  it('asks one answer among the written choices and ends on the rule', () => {
    const choices = ['white', 'draw', 'black'].map((id) => ({
      id,
      text: { en: id, fr: `${id} fr` },
    }));
    const card = buildEndgameLessonCard({
      ...buildBase(),
      kind: 'choice',
      choices,
      answerId: 'white',
    });
    expect(card).toEqual({
      cardId: 'endgame:opposition',
      skill: 'endgames',
      rating: 1200,
      board: { fen: FEN, orientation: 'white', introMoveUci: null, arePiecesHidden: false },
      steps: [
        {
          kind: 'choice',
          prompt: { kind: 'content', text: { en: 'Who wins?', fr: 'Qui gagne ?' } },
          choices: buildOrderedChoices(choices, 'opposition'),
          answerId: 'white',
          feedback: null,
          isTurnShown: true,
        },
      ],
      explanation: {
        kind: 'content',
        text: { en: 'Keep the opposition.', fr: "Garde l'opposition." },
      },
      sourceUrl: null,
    });
  });

  it('asks the moves of the solution, and accepts its first move alone when no other is written', () => {
    expect(buildEndgameLessonCard(buildMoveLesson()).steps).toEqual([
      {
        kind: 'moves',
        prompt: { kind: 'content', text: { en: 'Who wins?', fr: 'Qui gagne ?' } },
        solutionUci: ['e6d6', 'e8d8', 'e5e6'],
        acceptedFirstMovesUci: ['e6d6'],
        feedback: null,
      },
    ]);
  });

  it('accepts each written first move once', () => {
    const [step] = buildEndgameLessonCard(buildMoveLesson(['e6f6', 'e6d6'])).steps;
    expect(step).toMatchObject({ acceptedFirstMovesUci: ['e6d6', 'e6f6'] });
  });
});
