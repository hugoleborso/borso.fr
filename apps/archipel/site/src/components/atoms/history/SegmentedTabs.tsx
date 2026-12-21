import type { ReactNode } from 'react';
import { SEGMENT_CLASS_BY_STATE, SEGMENT_TRACK_CLASS } from '../segment.variants';

export interface TabChoice<TValue extends string> {
  readonly value: TValue;
  readonly label: string;
  readonly icon?: ReactNode;
}

interface SegmentedTabsProps<TValue extends string> {
  readonly label: string;
  readonly choices: readonly TabChoice<TValue>[];
  readonly selected: TValue;
  readonly onSelect: (value: TValue) => void;
}

// @FollowsBlueprint atom-plain
export function SegmentedTabs<TValue extends string>({
  label,
  choices,
  selected,
  onSelect,
}: SegmentedTabsProps<TValue>) {
  return (
    <div role="tablist" aria-label={label} className={SEGMENT_TRACK_CLASS}>
      {choices.map((choice) => {
        const isSelected = choice.value === selected;
        return (
          <button
            key={choice.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={SEGMENT_CLASS_BY_STATE[isSelected ? 'picked' : 'idle']}
            onClick={() => onSelect(choice.value)}
          >
            {choice.icon}
            <span className="truncate">{choice.label}</span>
          </button>
        );
      })}
    </div>
  );
}
