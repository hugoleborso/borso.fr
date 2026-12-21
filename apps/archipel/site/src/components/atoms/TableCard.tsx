import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface TableCardProps {
  readonly children: ReactNode;
  readonly isHighlighted?: boolean;
  readonly className?: string;
}

// @FollowsBlueprint atom-plain
export function TableCard({ children, isHighlighted = false, className = '' }: TableCardProps) {
  return (
    <section
      className={clsx(
        'bg-parchment rounded-panel shadow-panel flex flex-col gap-2 p-3',
        isHighlighted ? 'border-gold border-2' : 'border-parchment-edge/40 border',
        className,
      )}
    >
      {children}
    </section>
  );
}
