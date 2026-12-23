import { clsx } from 'clsx';

const CLASS_BY_TONE = {
  other: { track: 'bg-line', fill: 'bg-brick' },
  own: { track: 'bg-butter-line', fill: 'bg-ink' },
} as const;

interface GaugeProps {
  readonly percent: number;
  readonly tone: keyof typeof CLASS_BY_TONE;
}

// @FollowsBlueprint atom-lookup-variants
export function Gauge({ percent, tone }: GaugeProps) {
  const look = CLASS_BY_TONE[tone];
  return (
    <span className={clsx('block h-1.5 w-30 lg:w-47.5', look.track)}>
      <span className={clsx('block h-full', look.fill)} style={{ width: `${percent}%` }} />
    </span>
  );
}
