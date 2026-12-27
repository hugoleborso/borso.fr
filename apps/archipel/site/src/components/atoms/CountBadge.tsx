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
        'inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.8125rem] leading-5',
        tone === 'gold' ? 'bg-sun text-ink-on-panel' : 'bg-ink-on-panel text-on-dark',
      )}
      data-count-badge
    >
      {value}
    </span>
  );
}
