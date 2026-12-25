import { memo, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { GameReviewBadge } from '@/components/atoms/GameReviewBadge';
import { MiniBoard } from '@/components/atoms/MiniBoard';
import { formatRecentGameDate } from '@/games/game-date.utils';
import type { GameReviewKind } from '@/games/game-list.core';
import { describeGameOpening } from '@/games/game-opening.core';
import type { PlayedGame } from '@/games/played-game.types';
import type { OpeningIndex } from '@/openings-lookup/opening-lookup.core';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import {
  CADENCE_KEY_BY_TIME_CLASS,
  OUTCOME_KEY_BY_OUTCOME,
  REVIEW_KEY_BY_KIND,
} from './game-labels.core';

interface GameRowProps {
  game: PlayedGame;
  openingIndex: OpeningIndex;
  reviewKind: GameReviewKind;
  reviewCount: number;
  currentYear: number;
  boardStyle: BoardThemeId;
  onOpen: (gameId: string) => void;
}

// @FollowsBlueprint molecule-presentational
export const GameRow = memo(function GameRow({
  game,
  openingIndex,
  reviewKind,
  reviewCount,
  currentYear,
  boardStyle,
  onOpen,
}: GameRowProps) {
  const { t, i18n } = useTranslation();
  const opening = useMemo(() => describeGameOpening(game, openingIndex), [game, openingIndex]);
  return (
    <button
      type="button"
      className="flex items-center gap-3 w-full h-full text-left"
      onClick={() => onOpen(game.id)}
    >
      <MiniBoard fen={opening.fen} boardStyleId={boardStyle} orientation={game.readerSide} />
      <span className="flex flex-col flex-auto min-w-0">
        <span className="flex items-baseline justify-between gap-2">
          <span className="flex gap-1 min-w-0 font-bold">
            <span className="truncate">{game.opponentName}</span>{' '}
            <span className="shrink-0">({game.opponentRating})</span>
          </span>
          <span className="shrink-0 text-sm tabular-nums opacity-70">
            {formatRecentGameDate(game.endedAt, i18n.language, currentYear)}
          </span>
        </span>
        <span className="text-sm leading-5 truncate">
          {opening.name ?? t('games.row.no-opening')}
        </span>
        <span className="flex items-center justify-between gap-2 max-roomy:gap-1">
          <span className="text-sm leading-5 max-roomy:tracking-tight truncate tabular-nums">
            {t('games.row.facts', {
              outcome: t(OUTCOME_KEY_BY_OUTCOME[game.outcome]),
              cadence: t(CADENCE_KEY_BY_TIME_CLASS[game.timeClass]),
              rating: game.readerRating,
            })}
          </span>
          <GameReviewBadge
            kind={reviewKind}
            label={t(REVIEW_KEY_BY_KIND[reviewKind], { count: reviewCount })}
          />
        </span>
      </span>
    </button>
  );
});
