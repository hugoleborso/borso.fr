import { buildTrainingCardId } from '@domain/review-event.core';
import type { LocalizedText, TrainingBoard, TrainingCard } from '../training-card.types';
import { buildContentText, buildOrderedChoices, buildStillBoard } from './written-choice.core';
import type { WordEntry } from './written-content.types';

type WordSide = 'term' | 'definition';

interface WordQuestion {
  subject: string;
  asked: WordSide;
  answered: WordSide;
  board: TrainingBoard | null;
}

function buildExampleBoard(example: NonNullable<WordEntry['example']>): TrainingBoard {
  return { ...buildStillBoard(example), highlightSquares: example.highlight ?? [] };
}

function listOfferedWords(word: WordEntry, words: readonly WordEntry[]): WordEntry[] {
  const offeredIds = new Set([word.id, ...word.distractorIds]);
  return words.filter((candidate) => offeredIds.has(candidate.id));
}

function selectText(word: WordEntry, side: WordSide): LocalizedText {
  return word[side];
}

function buildWordCard(
  word: WordEntry,
  words: readonly WordEntry[],
  question: WordQuestion,
): TrainingCard {
  const choices = listOfferedWords(word, words).map((candidate) => ({
    id: candidate.id,
    text: selectText(candidate, question.answered),
  }));
  return {
    cardId: buildTrainingCardId('word', question.subject),
    skill: 'words',
    rating: word.rating,
    board: question.board,
    steps: [
      {
        kind: 'choice',
        prompt: buildContentText(selectText(word, question.asked)),
        choices: buildOrderedChoices(choices, question.subject),
        answerId: word.id,
        feedback: null,
      },
    ],
    explanation: null,
    sourceUrl: null,
  };
}

// @FollowsBlueprint core-projection
export function buildWordCards(words: readonly WordEntry[]): TrainingCard[] {
  return words.flatMap((word) => [
    buildWordCard(word, words, {
      subject: word.id,
      asked: 'definition',
      answered: 'term',
      board: word.example === null ? null : buildExampleBoard(word.example),
    }),
    buildWordCard(word, words, {
      subject: `${word.id}-meaning`,
      asked: 'term',
      answered: 'definition',
      board: null,
    }),
  ]);
}
