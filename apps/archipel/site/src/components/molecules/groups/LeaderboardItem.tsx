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
        'rounded-panel text-row flex h-[50px] shrink-0 items-center gap-1 px-2',
        row.rank === 1 ? 'bg-highlight' : 'bg-well',
      )}
    >
      <span
        className={cx(
          'font-display w-6 shrink-0 text-center',
          row.rank === 1 ? 'text-link' : 'text-ink-soft',
        )}
      >
        {row.rank}
      </span>
      <SeatDisc nickname={row.nickname} colour={row.colour} />
      <span className="font-display flex min-w-0 flex-1 items-center gap-1 leading-5">
        <span className="line-clamp-2 min-w-0 wrap-anywhere">{row.nickname}</span>
        {row.isYou ? <span className="text-ink-soft shrink-0">{t('you')}</span> : null}
        <span className="sr-only">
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
