import type { CardId } from '@domain/review-event.core';
import { use, useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { projectGameReview } from '@/games/game-list.core';
import { returnToGameListPlace } from '@/games/game-list-place.store';
import { readOpeningIndexRequest } from '@/games/game-openings.setup';
import { useListWindow } from '@/games/list-window.hook';
import type { GameAnalysis, PlayedGame } from '@/games/played-game.types';
import type { ValueByFlag } from '@/lib/componentTable.types';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import { GameRow } from './GameRow';

const LIST_CLASS = 'relative [--game-row-height:5.5rem] shorter:[--game-row-height:4.5rem]';

function measureRows(rowCount: number): string {
  return `calc(var(--game-row-height) * ${String(rowCount)})`;
}

const ROW_CLASS = 'absolute inset-x-0 top-0';

// @FollowsBlueprint component-lookup-table
const ROW_CLASS_BY_LAST: ValueByFlag<string> = {
  true: ROW_CLASS,
  false: ROW_CLASS + ' border-b border-rule',
};

interface GameListProps {
  games: readonly PlayedGame[];
  analysisByGameId: ReadonlyMap<string, GameAnalysis>;
  recalledCardIds: ReadonlySet<CardId>;
  boardStyle: BoardThemeId;
  onOpen: (gameId: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function GameList({
  games,
  analysisByGameId,
  recalledCardIds,
  boardStyle,
  onOpen,
}: GameListProps) {
  const { t } = useTranslation();
  const openingIndex = use(readOpeningIndexRequest());
  const [currentYear] = useState(() => new Date().getFullYear());
  const [list, setList] = useState<HTMLElement | null>(null);
  const { start, end } = useListWindow(list, games.length);

  const placeList = useCallback((element: HTMLElement | null) => {
    setList(element);
    if (element !== null) returnToGameListPlace();
  }, []);

  return (
    <ul
      ref={placeList}
      aria-label={t('games.list')}
      className={LIST_CLASS}
      style={{ height: measureRows(games.length) }}
    >
      {games.slice(start, end).map((game, offset) => {
        const review = projectGameReview(game, analysisByGameId.get(game.id), recalledCardIds);
        return (
          <li
            key={game.id}
            aria-setsize={games.length}
            aria-posinset={start + offset + 1}
            className={ROW_CLASS_BY_LAST[`${start + offset === games.length - 1}`]}
            style={{
              height: measureRows(1),
              transform: `translateY(${measureRows(start + offset)})`,
            }}
          >
            <GameRow
              game={game}
              openingIndex={openingIndex}
              reviewKind={review.kind}
              blunderCount={review.blunderCount}
              missCount={review.missCount}
              currentYear={currentYear}
              boardStyle={boardStyle}
              onOpen={onOpen}
            />
          </li>
        );
      })}
    </ul>
  );
}
