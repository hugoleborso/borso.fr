import { clsx } from 'clsx';
import { useId } from 'react';

interface SegmentedChoiceOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
}

interface SegmentedChoiceProps<TValue extends string> {
  readonly legend: string;
  readonly options: readonly SegmentedChoiceOption<TValue>[];
  readonly value: TValue;
  readonly onChange: (value: TValue) => void;
}

// @FollowsBlueprint molecule-choice-without-a-select
export function SegmentedChoice<TValue extends string>({
  legend,
  options,
  value,
  onChange,
}: SegmentedChoiceProps<TValue>) {
  const groupName = useId();
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{legend}</legend>
      <div className="flex gap-1 rounded-lg bg-trough p-1">
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <label
              key={option.value}
              className={clsx(
                'flex min-h-11 flex-1 cursor-pointer items-center justify-center rounded-md px-2 text-center text-sm font-semibold transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-mustard-deep',
                isSelected ? 'bg-paper text-ink shadow-paper' : 'text-ink-soft hover:text-ink',
              )}
            >
              <input
                type="radio"
                name={groupName}
                className="sr-only"
                checked={isSelected}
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
