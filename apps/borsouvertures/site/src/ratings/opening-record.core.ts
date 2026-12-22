import { type CardId, parseCardId, type ReviewEvent } from '@domain/review-event.core';
import type { PlayedGame } from '@/games/played-game.types';
import {
  findOpeningOfMoves,
  findOpeningOfPositionKey,
  type FoundOpening,
  type OpeningIndex,
} from '@/openings-lookup/opening-lookup.core';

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
    cardIds
      .map((cardId) => ({ cardId, parsed: parseCardId(cardId) }))
      .filter(({ parsed }) => parsed?.kind === 'name')
      .map(({ cardId, parsed }) => [
        cardId,
        findOpeningOfPositionKey(String(parsed?.subject), index),
      ]),
  );
}

export function countNameAnswers(events: readonly Pick<ReviewEvent, 'cardId'>[]): number {
  return events.filter((event) => parseCardId(event.cardId)?.kind === 'name').length;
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
