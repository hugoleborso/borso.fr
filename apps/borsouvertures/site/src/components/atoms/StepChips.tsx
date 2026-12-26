import type { ValueByFlag } from '@/lib/componentTable.types';

interface StepChip {
  position: number;
  label: string;
  isCurrent: boolean;
}

interface StepChipsProps {
  steps: readonly StepChip[];
  onSelect: (position: number) => void;
}

const CHIP_BASE = 'w-full min-h-11 px-1 rounded-choice font-bold leading-tight ';

// @FollowsBlueprint component-lookup-table
const CHIP_CLASS_BY_CURRENT: ValueByFlag<string> = {
  true: CHIP_BASE + 'bg-primary text-on-primary',
  false: CHIP_BASE + 'bg-surface text-ink',
};

// @FollowsBlueprint atom-plain
export function StepChips({ steps, onSelect }: StepChipsProps) {
  return (
    <ol className="grid grid-cols-4 gap-1.5">
      {steps.map(({ position, label, isCurrent }) => (
        <li key={position}>
          <button
            type="button"
            aria-current={isCurrent ? 'step' : undefined}
            className={CHIP_CLASS_BY_CURRENT[`${isCurrent}`]}
            onClick={() => onSelect(position)}
          >
            {label}
          </button>
        </li>
      ))}
    </ol>
  );
}
