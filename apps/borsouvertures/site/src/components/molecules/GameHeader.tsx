import { useTranslation } from 'react-i18next';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { formatGameDate } from '@/games/game-date.utils';
import type { PlayedGame } from '@/games/played-game.types';
import { BoardStageHeader } from './BoardStageHeader';
import {
  CADENCE_KEY_BY_TIME_CLASS,
  OUTCOME_KEY_BY_OUTCOME,
  SITE_KEY_BY_SITE,
} from './game-labels.core';

interface GameHeaderProps {
  game: PlayedGame;
  onBack: () => void;
}

// @FollowsBlueprint molecule-presentational
export function GameHeader({ game, onBack }: GameHeaderProps) {
  const { t, i18n } = useTranslation();
  return (
    <BoardStageHeader exitLabel={t('games.page.back')} exitIcon="chevron-left" onExit={onBack}>
      <div className="flex flex-1 flex-col min-w-0">
        <h2 className="text-lg font-heading font-heavy leading-tight truncate">
          {t('games.row.opponent', { name: game.opponentName, rating: game.opponentRating })}
        </h2>
        <p className="text-sm leading-5 truncate tabular-nums">
          {t('games.page.facts', {
            outcome: t(OUTCOME_KEY_BY_OUTCOME[game.outcome]),
            cadence: t(CADENCE_KEY_BY_TIME_CLASS[game.timeClass]),
            rating: game.readerRating,
            date: formatGameDate(game.endedAt, i18n.language),
          })}
        </p>
      </div>
      <div className="shrink-0">
        <ExternalLink href={game.url} label={t(SITE_KEY_BY_SITE[game.site])} />
      </div>
    </BoardStageHeader>
  );
}
