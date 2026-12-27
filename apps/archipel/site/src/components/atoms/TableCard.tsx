import { clsx } from 'clsx';
import type { ReactNode } from 'react';

type TableCardLayout = 'stack' | 'list' | 'rows';

interface TableCardProps {
  readonly children: ReactNode;
  readonly isHighlighted?: boolean;
  readonly label?: string;
  readonly layout?: TableCardLayout;
  readonly isShrinkable?: boolean;
}

const GAP_BY_LAYOUT: Readonly<Record<TableCardLayout, string>> = {
  stack: 'gap-2',
  list: 'gap-1',
  rows: 'gap-0',
};

// @FollowsBlueprint atom-plain
export function TableCard({
  children,
  isHighlighted = false,
  label,
  layout = 'stack',
  isShrinkable = false,
}: TableCardProps) {
  return (
    <section
      aria-label={label}
      className={clsx(
        'bg-parchment rounded-panel shadow-panel flex flex-col',
        GAP_BY_LAYOUT[layout],
        { 'min-h-0': isShrinkable },
        isHighlighted
          ? 'border-gold border-2 p-2.5'
          : 'px-2.5 py-[7.5px] short:in-data-tightens:py-[3px]',
      )}
    >
      {children}
    </section>
  );
}
