import { clsx } from 'clsx';
interface PointsCoinProps {
  readonly points: number;
  readonly size?: 'small' | 'large';
}

// @FollowsBlueprint atom-plain
export function PointsCoin({ points, size = 'small' }: PointsCoinProps) {
  return (
    <span
      className={clsx(
        'bg-gold text-gold-ink border-gold-deep inline-flex shrink-0 items-center justify-center rounded-full border-2 shadow-card',
        size === 'large' ? 'h-10 w-10 text-lg' : 'h-7 w-7 text-sm',
      )}
    >
      {points}
    </span>
  );
}
