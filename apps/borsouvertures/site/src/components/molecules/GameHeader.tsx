import { useTranslation } from 'react-i18next';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { OpponentLabel } from '@/components/atoms/OpponentLabel';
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
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="min-w-0 text-lg font-heading font-heavy leading-tight">
            <OpponentLabel name={game.opponentName} rating={game.opponentRating} />
          </h2>
          <span className="shrink-0 text-sm leading-5 tabular-nums">
            {formatGameDate(game.endedAt, i18n.language)}
          </span>
        </div>
        <div className="flex items-end justify-between gap-2">
          <p className="text-sm leading-5 whitespace-nowrap tabular-nums">
            {t('games.row.facts', {
              outcome: t(OUTCOME_KEY_BY_OUTCOME[game.outcome]),
              cadence: t(CADENCE_KEY_BY_TIME_CLASS[game.timeClass]),
              rating: game.readerRating,
            })}
          </p>
          <div className="shrink-0 -mt-6 [&>a]:items-end [&>a]:leading-5">
            <ExternalLink href={game.url} label={t(SITE_KEY_BY_SITE[game.site])} />
          </div>
        </div>
      </div>
    </BoardStageHeader>
  );
}
