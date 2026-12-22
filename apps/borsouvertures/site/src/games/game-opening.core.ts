import { findOpeningOfMoves, type OpeningIndex } from '@/openings-lookup/opening-lookup.core';
import { replayMoves } from './move-replay.core';
import type { PlayedGame } from './played-game.types';

const PLIES_SHOWN_WITHOUT_A_NAME = 8;

export interface GameOpening {
  openingName: string | null;
  name: string | null;
  variationName: string | null;
  fen: string;
}

// @FollowsBlueprint core-projection
export function describeGameOpening(game: PlayedGame, index: OpeningIndex): GameOpening {
  const found = findOpeningOfMoves(game.movesUci, index);
  const ply = found?.ply ?? PLIES_SHOWN_WITHOUT_A_NAME;
  const openingName = found?.openingName ?? null;
  const name = found?.lineName ?? null;
  return {
    openingName,
    name,
    variationName: name === openingName ? null : name,
    fen: replayMoves(game.movesUci.slice(0, ply)),
  };
}
