import type { ReactNode } from 'react';
import { listMeterBeads, type MeterBeadTone } from '@/training/training-view.core';
import { DISPLAY_CLASS } from './display-styles';

interface TrainingGoalMeterProps {
  label: string;
  value: ReactNode;
  percent: number;
}

const FULL_PERCENT = 100;
const BEADS_START_ORDER = 2;

const VALUE_CLASS = DISPLAY_CLASS + ' text-xl leading-none text-meter-value';

const BEAD_CLASS =
  'relative h-full min-w-0 flex-1 max-w-(--meter-bead-width) rounded-meter origin-left';

const CLASS_BY_TONE: Record<MeterBeadTone, string> = {
  filled: BEAD_CLASS + ' bg-meter-on shadow-meter animate-meter-in',
  last:
    BEAD_CLASS +
    ' z-1 bg-meter-last shadow-meter scale-(--meter-last-scale) border-r-(length:--border-meter) border-outline animate-meter-last-in',
  empty: BEAD_CLASS + ' bg-meter-track',
};

// @FollowsBlueprint atom-lookup-variants
export function TrainingGoalMeter({ label, value, percent }: TrainingGoalMeterProps) {
  return (
    <div className="flex flex-col flex-1 gap-1.5 w-full min-w-0 p-(--pad-day) rounded-choice border-(length:--border-chip) border-outline bg-chip-day text-on-chip-day shadow-chip-day -rotate-(--tilt-meter)">
      <div className="flex items-baseline justify-between gap-2 tabular-nums">
        <span className="text-sm font-bold opacity-90">{label}</span>
        <span className={VALUE_CLASS}>{value}</span>
      </div>
      <div
        role="progressbar"
        aria-label={label}
        aria-valuenow={percent}
        aria-valuemin={0}
        aria-valuemax={FULL_PERCENT}
        className="relative flex justify-between h-(--meter-height) gap-(--meter-gap) rounded-meter-track border-(length:--border-meter) border-outline [clip-path:var(--clip-meter)] before:absolute before:inset-x-1.5 before:top-1/2 before:h-(--meter-rail) before:-translate-y-1/2 before:bg-meter-track"
      >
        {listMeterBeads(percent).map((bead) => (
          <span
            key={bead.id}
            className={CLASS_BY_TONE[bead.tone]}
            style={{
              animationDelay: `calc(var(--motion-stagger) * ${String(bead.order + BEADS_START_ORDER)})`,
            }}
          />
        ))}
      </div>
    </div>
  );
}
