import { clsx } from 'clsx';
interface CountBadgeProps {
  readonly value: number | string;
  readonly tone?: 'ink' | 'gold';
}

// @FollowsBlueprint atom-plain
export function CountBadge({ value, tone = 'ink' }: CountBadgeProps) {
  return (
    <span
      className={clsx(
        'rounded-chip inline-flex min-w-5 items-center justify-center px-1 text-xs leading-5',
        tone === 'gold' ? 'bg-gold text-gold-ink' : 'bg-ink-chip text-on-dark',
      )}
    >
      {value}
    </span>
  );
}
