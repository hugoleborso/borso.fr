import { use } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { describeGameOpening } from '@/games/game-opening.core';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import type { PlayedGame } from '@/games/played-game.types';
import { SITE_KEY_BY_SITE } from './game-labels.core';

interface GameSourceRowProps {
  game: PlayedGame;
}

// @FollowsBlueprint molecule-presentational
export function GameSourceRow({ game }: GameSourceRowProps) {
  const { t } = useTranslation();
  const opening = describeGameOpening(game, use(readOpeningIndexRequest()));
  return (
    <div className="flex items-center justify-between gap-4">
      <p className="min-w-0 text-sm leading-tight text-ink-muted line-clamp-2">
        {opening.name ?? t('games.row.no-opening')}
      </p>
      <div className="shrink-0">
        <ExternalLink
          href={game.url}
          label={t('games.page.site-link', { site: t(SITE_KEY_BY_SITE[game.site]) })}
        />
      </div>
    </div>
  );
}
