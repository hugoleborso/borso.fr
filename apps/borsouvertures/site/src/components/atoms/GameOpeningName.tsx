import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { describeGameOpening } from '@/games/game-opening.core';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import type { PlayedGame } from '@/games/played-game.types';

interface GameOpeningNameProps {
  game: PlayedGame;
}

// @FollowsBlueprint atom-plain
export function GameOpeningName({ game }: GameOpeningNameProps) {
  const { t } = useTranslation();
  const { name } = describeGameOpening(game, use(readOpeningIndexRequest()));
  return (
    <p className="text-sm leading-tight text-ink-muted text-pretty">
      {name ?? t('games.row.no-opening')}
    </p>
  );
}
