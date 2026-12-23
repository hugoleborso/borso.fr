import type { JSX, ReactNode } from 'react';

export interface ListDividerProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ListDivider({ children }: ListDividerProps): JSX.Element {
  return (
    <li data-divider="" className="border-b border-line bg-sunk">
      <h2 className="flex items-center gap-2 m-0 px-3 py-2 text-label text-ink-muted">
        {children}
      </h2>
    </li>
  );
}
