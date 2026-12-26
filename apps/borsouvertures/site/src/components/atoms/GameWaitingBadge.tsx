import { useTranslation } from 'react-i18next';
import type { ReplayKind } from '@/games/played-game.types';
import { GradeSign } from './GradeSign';

const WAITING_KEY_BY_KIND = {
  blunder: 'games.row.review.blunders-to-replay',
  miss: 'games.row.review.misses-to-replay',
} as const satisfies Record<ReplayKind, string>;

interface GameWaitingBadgeProps {
  blunderCount: number;
  missCount: number;
}

// @FollowsBlueprint atom-plain
export function GameWaitingBadge({ blunderCount, missCount }: GameWaitingBadgeProps) {
  const { t } = useTranslation();
  const waiting = [
    { kind: 'blunder', count: blunderCount },
    { kind: 'miss', count: missCount },
  ] as const;
  return (
    <span className="flex shrink-0 gap-2.5 text-sm leading-5 font-bold tabular-nums">
      {waiting
        .filter(({ count }) => count > 0)
        .map(({ kind, count }) => (
          <span key={kind} className="relative flex items-center gap-1">
            <GradeSign grade={kind} />
            <span aria-hidden="true">{count}</span>
            <span className="sr-only">{t(WAITING_KEY_BY_KIND[kind], { count })}</span>
          </span>
        ))}
    </span>
  );
}
