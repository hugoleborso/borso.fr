import { clsx } from 'clsx';
interface PointsCoinProps {
  readonly points: number;
  readonly size?: 'small' | 'score';
}

// @FollowsBlueprint atom-plain
export function PointsCoin({ points, size = 'small' }: PointsCoinProps) {
  return (
    <span
      className={clsx(
        'bg-sun text-ink-on-panel inline-flex shrink-0 items-center justify-center rounded-full font-display',
        size === 'score' ? 'size-7.5 text-action' : 'h-7 w-7 text-base',
      )}
    >
      {points}
    </span>
  );
}
