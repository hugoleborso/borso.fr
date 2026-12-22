import { clsx } from 'clsx';
import { GameIcon } from '@site/components/atoms/GameIcon';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import {
  SEGMENT_CLASS_BY_STATE,
  SEGMENT_TRACK_CLASS,
} from '@site/components/atoms/segment.variants';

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

const ICON_SIZE = { iconOnly: 18, labelled: 20 } as const;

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
      className={clsx(SEGMENT_TRACK_CLASS, { 'w-29': isIconOnly })}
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
            className={SEGMENT_CLASS_BY_STATE[isChosen ? 'picked' : 'idle']}
          >
            <GameIcon
              concept={option.concept}
              size={isIconOnly ? ICON_SIZE.iconOnly : ICON_SIZE.labelled}
            />
            {isIconOnly ? null : <span>{option.label}</span>}
          </button>
        );
      })}
    </div>
  );
}
