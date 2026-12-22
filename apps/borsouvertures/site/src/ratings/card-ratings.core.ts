import type { CardId, ReviewEvent } from '@domain/review-event.core';
import { buildBlunderCardId, listBlundersToReplay } from '@/games/blunder-cards.core';
import type { GameAnalysis, PlayedGame } from '@/games/played-game.types';
import type { Skill } from '@/training/training-card.types';
import { findSessionSkill, SKILLS } from './card-skill.core';

export type CardRatings = ReadonlyMap<CardId, number>;
export type CardRatingsBySkill = ReadonlyMap<Skill, CardRatings>;

export interface GameBlunderReading {
  game: PlayedGame;
  cardId: CardId;
  analysedAt: string;
}

export function listAnsweredSkills(events: readonly Pick<ReviewEvent, 'cardId'>[]): Skill[] {
  const answered = new Set(events.map((event) => findSessionSkill(event.cardId)));
  return SKILLS.filter((skill) => answered.has(skill));
}

export function listSkillsToRate(
  events: readonly Pick<ReviewEvent, 'cardId'>[],
  askedSkill: Skill,
): Skill[] {
  const answered = listAnsweredSkills(events);
  return SKILLS.filter((skill) => skill === askedSkill || answered.includes(skill));
}

export function listGameBlunders(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): GameBlunderReading[] {
  const gameById = new Map(games.map((game) => [game.id, game]));
  return analyses.flatMap((analysis) => {
    const game = gameById.get(analysis.id);
    if (game === undefined) return [];
    return listBlundersToReplay(game, analysis).map(({ ply }) => ({
      game,
      cardId: buildBlunderCardId(game.id, ply),
      analysedAt: analysis.analysedAt,
    }));
  });
}

export function rateGameBlunders(
  games: readonly PlayedGame[],
  analyses: readonly GameAnalysis[],
): CardRatings {
  return new Map(
    listGameBlunders(games, analyses).map(({ cardId, game }) => [cardId, game.readerRating]),
  );
}

// @FollowsBlueprint core-projection
export function mergeCardRatings(
  ratingsBySkill: CardRatingsBySkill,
  blunderRatings: CardRatings,
): CardRatings {
  return new Map([
    ...[...ratingsBySkill.values()].flatMap((ratings) => [...ratings]),
    ...blunderRatings,
  ]);
}
