import { use } from 'react';
import { describeGameOpening } from '@/games/game-opening.core';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import type { PlayedGame } from '@/games/played-game.types';

interface GameVariationProps {
  game: PlayedGame;
}

// @FollowsBlueprint atom-null-render
export function GameVariation({ game }: GameVariationProps) {
  const { variationName } = describeGameOpening(game, use(readOpeningIndexRequest()));
  return variationName === null ? null : <p className="font-bold leading-snug">{variationName}</p>;
}
