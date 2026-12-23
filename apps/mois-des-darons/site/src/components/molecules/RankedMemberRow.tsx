import { clsx } from 'clsx';
import { useTranslation } from 'react-i18next';
import type { RankedMember, WaitingMember } from '../../lib/queries/standings.queries';
import { Gauge } from '../atoms/Gauge';
import { selectGaugePercent } from './ranked-member-row.core';
import { FittedName } from '../atoms/FittedName';

interface RankedMemberRowProps {
  readonly member: RankedMember | WaitingMember;
  readonly isOwn: boolean;
}

// @FollowsBlueprint molecule-presentational
export function RankedMemberRow({ member, isOwn }: RankedMemberRowProps) {
  const { t } = useTranslation();
  const { pseudo, goalPoints } = member;
  const ranked = 'rank' in member ? member : null;
  return (
    <li
      aria-current={isOwn}
      className={clsx(
        'flex max-h-15.5 min-h-11.25 flex-1 items-center gap-3 border-b border-line px-5 lg:max-h-17 lg:min-h-12',
        isOwn ? 'bg-butter-deep' : 'bg-paper',
      )}
    >
      <span className="min-w-6 font-display text-[1.625rem] leading-none">{ranked?.rank}</span>
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <FittedName
          className={clsx(
            'text-[1.0625rem] leading-tight',
            isOwn ? 'font-extrabold' : 'font-semibold',
          )}
        >
          {pseudo}
        </FittedName>
        {goalPoints === null ? null : (
          <span className="flex items-center gap-2 text-xs leading-none font-semibold">
            <Gauge
              percent={selectGaugePercent(ranked?.points ?? 0, goalPoints)}
              tone={isOwn ? 'own' : 'other'}
            />
            <span className="sr-only">{t('goal.label')}</span>
            {goalPoints}
          </span>
        )}
      </span>
      {ranked === null ? null : (
        <span
          className={clsx(
            'font-display text-[2rem] leading-none',
            ranked.rank === 1 ? 'text-brick' : null,
          )}
        >
          {ranked.points}
        </span>
      )}
    </li>
  );
}
