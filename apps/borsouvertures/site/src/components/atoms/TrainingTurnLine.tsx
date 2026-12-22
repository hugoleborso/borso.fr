import type { Side } from '@/state/persistedState.utils';

interface TrainingTurnLineProps {
  side: Side;
  label: string;
}

const DISC_CLASS = 'size-5 rounded-badge border-(length:--border-choice) border-ink';

const DISC_CLASS_BY_SIDE: Record<Side, string> = {
  white: DISC_CLASS + ' bg-evaluation-white',
  black: DISC_CLASS + ' bg-evaluation-black',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingTurnLine({ side, label }: TrainingTurnLineProps) {
  return (
    <p className="flex items-center gap-2 text-base text-ink-muted">
      <span aria-hidden="true" className={DISC_CLASS_BY_SIDE[side]} />
      {label}
    </p>
  );
}
