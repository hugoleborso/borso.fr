import { useTranslation } from 'react-i18next';
import {
  formatGameDate,
  isGameFinished,
  type MyGame,
  selectWinners,
} from '@site/lib/my-games.core';
import { Glyph } from '../atoms/Glyph';
import { PlayerMark } from '../atoms/PlayerMark';

export interface MyGameCardProps {
  readonly game: MyGame;
  readonly onOpen: (joinCode: string) => void;
}

// @FollowsBlueprint molecule-presentational
export function MyGameCard({ game, onOpen }: MyGameCardProps) {
  const { t, i18n } = useTranslation();
  const isFinished = isGameFinished(game);
  return (
    <button
      type="button"
      aria-label={t('account.openGame', { code: game.joinCode })}
      onClick={() => {
        onOpen(game.joinCode);
      }}
      className="flex min-h-11 w-full cursor-pointer flex-col gap-2 rounded-tile p-3 text-left panel"
    >
      <span className="flex items-center justify-between text-xs font-semibold text-muted">
        {formatGameDate(game.openedAt, i18n.language)}
        {game.myRank === null ? null : (
          <span className="font-extrabold text-accent">#{game.myRank}</span>
        )}
      </span>
      <span className="flex flex-wrap gap-1">
        {game.players.map((player) => (
          <PlayerMark key={player.seat} avatar={player.avatar} color={player.color} size="tiny" />
        ))}
      </span>
      {isFinished ? (
        <span className="flex flex-wrap items-center gap-1">
          <Glyph name="crown" className="size-5 text-accent" />
          {selectWinners(game).map((winner) => (
            <PlayerMark key={winner.seat} avatar={winner.avatar} color={winner.color} size="tiny" />
          ))}
        </span>
      ) : (
        <span className="font-display text-xl leading-none">
          {t('common.round', { number: game.currentRound })}
        </span>
      )}
    </button>
  );
}
