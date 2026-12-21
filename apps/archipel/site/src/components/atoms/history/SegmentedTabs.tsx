import { cx } from 'class-variance-authority';
import type { ReactNode } from 'react';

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
    <div
      role="tablist"
      aria-label={label}
      className="bg-parchment-light rounded-panel flex shrink-0 gap-1 p-[3px]"
    >
      {choices.map((choice) => {
        const isSelected = choice.value === selected;
        return (
          <button
            key={choice.value}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={cx(
              'rounded-panel font-display flex h-11 min-w-0 flex-1 items-center justify-center gap-1.5 px-1.5 text-sm',
              isSelected ? 'bg-parchment border-gold text-ink border-2' : 'text-ink-soft',
            )}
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
