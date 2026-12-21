import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';

export interface ChoiceOption<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
  readonly concept: IconConcept;
}

interface SegmentedChoiceProps<TValue extends string> {
  readonly options: readonly ChoiceOption<TValue>[];
  readonly chosen: TValue;
  readonly label: string;
  readonly onChoose: (value: TValue) => void;
  readonly isIconOnly?: boolean;
}

// @FollowsBlueprint molecule-choice-without-a-select
export function SegmentedChoice<TValue extends string>({
  options,
  chosen,
  label,
  onChoose,
  isIconOnly = false,
}: SegmentedChoiceProps<TValue>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="bg-parchment-light/70 rounded-panel flex gap-1 p-1"
    >
      {options.map((option) => {
        const isChosen = option.value === chosen;
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={isChosen}
            aria-label={option.label}
            onClick={() => onChoose(option.value)}
            className={clsx(
              'pressable rounded-panel flex min-h-11 flex-1 items-center justify-center gap-2 px-3 text-base',
              isChosen
                ? 'bg-parchment-light border-gold shadow-button border-2'
                : 'border-2 border-transparent',
            )}
          >
            <GameIcon concept={option.concept} size={20} />
            {isIconOnly ? null : <span>{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
