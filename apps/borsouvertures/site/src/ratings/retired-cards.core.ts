import type { CardId } from '@domain/review-event.core';

const RETIRED_RATING_BY_CARD_ID = {
  'strategy:grand-prix-pin-the-defender': 1350,
  'strategy:scandinavian-give-the-bishop': 1350,
  'strategy:italian-take-the-centre-pawn': 1250,
  'strategy:french-pieces-in-the-centre': 1500,
  'strategy:save-your-pawn-structure': 1350,
  'strategy:scandinavian-answer-the-discovery': 1300,
};

// @FollowsBlueprint core-lookup-table
export const RETIRED_CARD_RATINGS: ReadonlyMap<CardId, number> = new Map(
  Object.entries(RETIRED_RATING_BY_CARD_ID),
);
