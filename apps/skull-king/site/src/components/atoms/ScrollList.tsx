import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface ScrollListProps {
  readonly label?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-scroll-list
export function ScrollList({ label, className, children }: ScrollListProps) {
  return (
    <ul
      data-scrolls="list"
      aria-label={label}
      className={clsx('m-0 min-h-28 scroll-py-2 list-none outline-none', className)}
    >
      {children}
    </ul>
  );
}
