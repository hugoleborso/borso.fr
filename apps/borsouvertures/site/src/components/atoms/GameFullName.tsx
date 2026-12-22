import { use } from 'react';
import { describeGameOpening } from '@/games/game-opening.core';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import type { PlayedGame } from '@/games/played-game.types';

interface GameFullNameProps {
  game: PlayedGame;
}

// @FollowsBlueprint atom-null-render
export function GameFullName({ game }: GameFullNameProps) {
  const { fullName } = describeGameOpening(game, use(readOpeningIndexRequest()));
  return fullName === null ? null : <p className="font-bold leading-snug">{fullName}</p>;
}
