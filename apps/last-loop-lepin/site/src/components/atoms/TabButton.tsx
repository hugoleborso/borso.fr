import clsx from 'clsx';
import type { ReactNode } from 'react';

const TAB_CLASS =
  'min-h-12 short:min-h-11 border-0 border-l-2 border-ink font-mono text-[12px] font-semibold uppercase tracking-[1px] first:border-l-0 sm:tracking-[2px]';

const TAB_CLASS_BY_STATE: Readonly<Record<'on' | 'off', string>> = {
  on: 'bg-ink text-paper',
  off: 'bg-card text-ink',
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
