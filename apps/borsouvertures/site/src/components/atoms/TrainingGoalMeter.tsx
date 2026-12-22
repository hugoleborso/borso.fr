import type { ReactNode } from 'react';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { listMeterBeads } from '@/training/training-view.core';

interface TrainingGoalMeterProps {
  label: string;
  value: ReactNode;
  percent: number;
}

const FULL_PERCENT = 100;

const BEAD_CLASS = 'flex-1 rounded-progress shadow-bead';

const BEAD_CLASS_BY_FILLED: ValueByFlag<string> = {
  true: BEAD_CLASS + ' bg-points animate-segment-in',
  false: BEAD_CLASS + ' bg-progress-track',
};

// @FollowsBlueprint atom-plain
export function TrainingGoalMeter({ label, value, percent }: TrainingGoalMeterProps) {
  return (
    <div className="flex flex-col gap-1.5 w-full">
      <div className="flex justify-between gap-3 text-sm font-bold tabular-nums">
        <span>{label}</span>
        <span>{value}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={FULL_PERCENT}
        className="flex h-4 gap-(--bead-gap)"
      >
        {listMeterBeads(percent).map((bead) => (
          <span
            key={bead.id}
            className={BEAD_CLASS_BY_FILLED[`${bead.isFilled}`]}
            style={{ animationDelay: `calc(var(--motion-stagger) * ${String(bead.order)})` }}
          />
        ))}
      </div>
    </div>
  );
}
