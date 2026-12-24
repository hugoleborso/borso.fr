import { clsx } from 'clsx';
import { useId } from 'react';

const CLASS_BY_VARIANT = {
  field: {
    row: 'bg-sunk text-[0.9375rem] lg:text-base',
    segment:
      'min-h-11 px-[min(0.875rem,5vw-0.5rem)] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink sideways:px-1.5',
    selected: 'bg-ink text-paper',
    other: 'text-ink-soft hover:text-ink',
  },
  grid: {
    row: 'flex-wrap bg-sunk text-[0.9375rem] lg:text-base',
    segment:
      'min-h-[calc(3rem-var(--window-shortage)*0.03)] basis-1/2 px-[min(0.875rem,5vw-0.3rem)] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ink',
    selected: 'bg-ink text-paper',
    other: 'text-ink-soft hover:text-ink',
  },
  tabs: {
    row: 'bg-ink text-sm lg:text-base',
    segment:
      'min-h-11 px-[min(0.875rem,5vw-0.8rem)] has-[:focus-visible]:-outline-offset-5 has-[:focus-visible]:outline-butter sideways:px-1 lg:min-h-12',
    selected: 'bg-brick text-paper',
    other: 'text-paper hover:bg-ink-deep',
  },
} as const;

interface SegmentedChoiceOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
  readonly isDisabled?: boolean;
}

interface SegmentedChoiceProps<TValue extends string> {
  readonly legend: string;
  readonly options: readonly SegmentedChoiceOption<TValue>[];
  readonly value: TValue;
  readonly onChange: (value: TValue) => void;
  readonly variant?: keyof typeof CLASS_BY_VARIANT;
}

// @FollowsBlueprint molecule-choice-without-a-select
export function SegmentedChoice<TValue extends string>({
  legend,
  options,
  value,
  onChange,
  variant = 'field',
}: SegmentedChoiceProps<TValue>) {
  const groupName = useId();
  const look = CLASS_BY_VARIANT[variant];
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className={clsx('flex font-bold', look.row)}>
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <label
              key={option.value}
              className={clsx(
                'relative flex min-w-fit flex-1 cursor-pointer items-center justify-center text-center transition-colors has-[:focus-visible]:outline-3',
                look.segment,
                isSelected ? look.selected : look.other,
                'has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-40',
              )}
            >
              <input
                type="radio"
                name={groupName}
                className="sr-only"
                checked={isSelected}
                disabled={option.isDisabled}
                onChange={() => {
                  onChange(option.value);
                }}
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
