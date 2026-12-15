import clsx from 'clsx';

export type ProgressBarTone = 'followed' | 'not-followed';

const FILL_CLASS_BY_TONE: Readonly<Record<ProgressBarTone, string>> = {
  followed: 'bg-rust',
  'not-followed': 'bg-forest',
};

const PERCENT = 100;

interface ProgressBarProps {
  readonly fraction: number;
  readonly tone: ProgressBarTone;
}

// @FollowsBlueprint atom-lookup-variants
export function ProgressBar({ fraction, tone }: ProgressBarProps) {
  return (
    <span className="block h-1 w-full max-w-[120px] bg-line" aria-hidden="true">
      <span
        className={clsx('block h-full', FILL_CLASS_BY_TONE[tone])}
        style={{ width: `${fraction * PERCENT}%` }}
      />
    </span>
  );
}
