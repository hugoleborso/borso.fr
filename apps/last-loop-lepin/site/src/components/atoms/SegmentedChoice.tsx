import clsx from 'clsx';

const GROUP_CLASS = 'grid shrink-0 auto-cols-fr grid-flow-col border-2 border-ink bg-card';

const OPTION_CLASS =
  'min-h-11 border-0 border-l-2 border-ink px-1 font-mono text-[12px] font-semibold uppercase sm:px-2 sm:tracking-[0.08em] first:border-l-0';

const OPTION_CLASS_BY_STATE: Readonly<Record<'on' | 'off', string>> = {
  on: 'bg-ink text-paper',
  off: 'bg-card text-ink',
};

export interface SegmentedOption<Value extends string> {
  readonly value: Value;
  readonly label: string;
}

interface SegmentedChoiceProps<Value extends string> {
  readonly label: string;
  readonly options: readonly SegmentedOption<Value>[];
  readonly selected: Value;
  readonly onSelect: (value: Value) => void;
}

// @FollowsBlueprint atom-lookup-variants
export function SegmentedChoice<Value extends string>({
  label,
  options,
  selected,
  onSelect,
}: SegmentedChoiceProps<Value>) {
  return (
    <div role="group" aria-label={label} className={GROUP_CLASS}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === selected}
          className={clsx(
            OPTION_CLASS,
            OPTION_CLASS_BY_STATE[option.value === selected ? 'on' : 'off'],
          )}
          onClick={() => {
            onSelect(option.value);
          }}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
