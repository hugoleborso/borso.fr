import clsx from 'clsx';

export type FilterChipTone = 'alert' | 'done';

const CHIP_CLASS =
  'min-h-11 flex-1 border-2 border-ink font-mono text-[12px] font-semibold uppercase tracking-[1px]';

const CHIP_CLASS_BY_TONE: Readonly<Record<FilterChipTone, string>> = {
  alert: 'bg-rust text-white',
  done: 'bg-forest text-paper',
};

const UNSELECTED_CHIP_CLASS = 'bg-bg-elev text-ink';

export interface FilterChip<Value extends string> {
  readonly value: Value;
  readonly label: string;
  readonly tone: FilterChipTone;
}

interface FilterChipsProps<Value extends string> {
  readonly chips: readonly FilterChip<Value>[];
  readonly selected: Value;
  readonly onSelect: (value: Value) => void;
}

// @FollowsBlueprint atom-lookup-variants
export function FilterChips<Value extends string>({
  chips,
  selected,
  onSelect,
}: FilterChipsProps<Value>) {
  return (
    <div className="flex shrink-0 gap-2">
      {chips.map((chip) => (
        <button
          type="button"
          key={chip.value}
          aria-pressed={selected === chip.value}
          className={clsx(
            CHIP_CLASS,
            selected === chip.value ? CHIP_CLASS_BY_TONE[chip.tone] : UNSELECTED_CHIP_CLASS,
          )}
          onClick={() => {
            onSelect(chip.value);
          }}
        >
          {chip.label}
        </button>
      ))}
    </div>
  );
}
