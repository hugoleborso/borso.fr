import { type CardId, parseCardId, type ReviewEvent } from '@domain/review-event.core';
import type { PlayedGame } from '@/games/played-game.types';
import {
  findOpeningOfMoves,
  findOpeningOfPositionKey,
  type FoundOpening,
  type OpeningIndex,
} from '@/openings-lookup/opening-lookup.core';
import { FEWEST_ANSWERS_FOR_A_GAP, FEWEST_GAMES_FOR_A_GAP } from './rating-gap.core';

export type OpeningByKey = ReadonlyMap<string, FoundOpening>;

function keepFound(found: readonly (readonly [string, FoundOpening | null])[]): OpeningByKey {
  return new Map(
    found.flatMap(([key, opening]) => (opening === null ? [] : [[key, opening] as const])),
  );
}

export function mapOpeningByGameId(
  games: readonly PlayedGame[],
  index: OpeningIndex,
): OpeningByKey {
  return keepFound(games.map((game) => [game.id, findOpeningOfMoves(game.movesUci, index)]));
}

export function mapOpeningByCardId(
  events: readonly Pick<ReviewEvent, 'cardId'>[],
  index: OpeningIndex,
): OpeningByKey {
  const cardIds = [...new Set<CardId>(events.map((event) => event.cardId))];
  return keepFound(
    cardIds.flatMap((cardId) => {
      const namedCard = parseCardId(cardId);
      if (namedCard?.kind !== 'name') return [];
      return [[cardId, findOpeningOfPositionKey(namedCard.subject, index)] as const];
    }),
  );
}

function countNameAnswers(events: readonly Pick<ReviewEvent, 'cardId'>[]): number {
  return events.filter((event) => parseCardId(event.cardId)?.kind === 'name').length;
}

export function hasOpeningToName(
  games: readonly PlayedGame[],
  events: readonly Pick<ReviewEvent, 'cardId'>[],
): boolean {
  return games.length > 0 || countNameAnswers(events) > 0;
}

export function canCompareOpenings(
  games: readonly PlayedGame[],
  events: readonly Pick<ReviewEvent, 'cardId'>[],
): boolean {
  return (
    games.length >= FEWEST_GAMES_FOR_A_GAP && countNameAnswers(events) >= FEWEST_ANSWERS_FOR_A_GAP
  );
}

export function pickOpeningIds(openingByKey: OpeningByKey): ReadonlyMap<string, string> {
  return new Map([...openingByKey].map(([key, opening]) => [key, opening.openingId]));
}

// @FollowsBlueprint core-projection
export function mapOpeningNameById(
  openingsByKey: readonly OpeningByKey[],
): ReadonlyMap<string, string> {
  return new Map(
    openingsByKey.flatMap((openingByKey) =>
      [...openingByKey.values()].map(({ openingId, openingName }) => [openingId, openingName]),
    ),
  );
}
