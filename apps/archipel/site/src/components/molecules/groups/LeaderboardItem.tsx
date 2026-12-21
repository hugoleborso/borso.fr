import { GameIcon } from '@site/components/atoms/GameIcon';
import { SeatDisc } from '@site/components/atoms/history/SeatDisc';
import type { LeaderboardRow } from '@site/lib/groups/groups.queries';
import { cx } from 'class-variance-authority';
import { Crown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface LeaderboardItemProps {
  readonly row: LeaderboardRow;
  readonly winRate: string;
  readonly averagePoints: string;
}

// @FollowsBlueprint molecule-presentational
export function LeaderboardItem({ row, winRate, averagePoints }: LeaderboardItemProps) {
  const { t } = useTranslation('groups');
  return (
    <li
      className={cx(
        'rounded-panel flex min-h-14 items-center gap-2 px-2 py-1.5',
        row.rank === 1 ? 'bg-gold-light' : 'bg-parchment-off/60',
      )}
    >
      <span className="font-display w-4 shrink-0 text-center">{row.rank}</span>
      <SeatDisc nickname={row.nickname} colour={row.colour} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display truncate">
          {row.nickname}
          {row.isYou ? <span className="text-ink-soft"> {t('you')}</span> : null}
        </span>
        <span className="text-ink-soft text-xs leading-tight">
          {t('board.detail', { count: row.gamesPlayed, rate: winRate, average: averagePoints })}
        </span>
      </span>
      <span
        className="font-display flex shrink-0 items-center gap-1 text-sm"
        aria-label={t('board.wins', { count: row.wins })}
      >
        <Crown aria-hidden="true" className="text-gold-deep size-4" />
        {row.wins}
      </span>
      <span
        className="font-display flex w-11 shrink-0 items-center justify-end gap-1 text-sm"
        aria-label={t('board.points', { count: row.totalPoints })}
      >
        <GameIcon concept="marker.victory-point" size={16} />
        {row.totalPoints}
      </span>
    </li>
  );
}
