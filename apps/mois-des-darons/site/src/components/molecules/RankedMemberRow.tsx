import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RankedMember } from '../../lib/queries/standings.queries';
import { Gauge } from '../atoms/Gauge';
import { selectGaugePercent } from './ranked-member-row.core';

interface RankedMemberRowProps {
  readonly member: RankedMember;
  readonly isOwn: boolean;
}

// @FollowsBlueprint molecule-presentational
export function RankedMemberRow({ member, isOwn }: RankedMemberRowProps) {
  const { t } = useTranslation();
  const { rank, pseudo, points, goalPoints } = member;
  return (
    <li
      aria-current={isOwn}
      className={clsx(
        'flex h-15.5 items-center gap-3 border-b border-line px-5 lg:h-17',
        isOwn ? 'bg-butter-deep' : 'bg-paper',
      )}
    >
      <span className="min-w-6 font-display text-[1.625rem]">{rank}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span
          className={clsx(
            'truncate text-[1.0625rem] leading-tight',
            isOwn ? 'font-extrabold' : 'font-semibold',
          )}
        >
          {pseudo}
        </span>
        {goalPoints === null ? null : (
          <span className="flex items-center gap-2 text-xs leading-none font-semibold">
            <Gauge
              percent={selectGaugePercent(points, goalPoints)}
              tone={isOwn ? 'own' : 'other'}
            />
            <span className="sr-only">{t('goal.label')}</span>
            {goalPoints}
          </span>
        )}
      </span>
      <span className={clsx('font-display text-[2rem]', rank === 1 ? 'text-brick' : null)}>
        {points}
      </span>
    </li>
  );
}
