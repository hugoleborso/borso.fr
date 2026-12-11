import clsx from 'clsx';
import type { ReactNode } from 'react';

const TAB_CLASS =
  '-mb-0.5 min-h-12 border-0 border-b-4 bg-transparent font-display text-[15px] font-black uppercase';

const TAB_CLASS_BY_STATE: Readonly<Record<'on' | 'off', string>> = {
  on: 'border-rust text-ink',
  off: 'border-transparent text-ink-3',
};

interface TabButtonProps {
  readonly id: string;
  readonly panelId: string;
  readonly isSelected: boolean;
  readonly onSelect: () => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function TabButton({ id, panelId, isSelected, onSelect, children }: TabButtonProps) {
  return (
    <button
      type="button"
      role="tab"
      id={id}
      aria-controls={panelId}
      aria-selected={isSelected}
      className={clsx(TAB_CLASS, TAB_CLASS_BY_STATE[isSelected ? 'on' : 'off'])}
      onClick={onSelect}
    >
      {children}
    </button>
  );
}
