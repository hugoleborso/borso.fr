import type { JSX, ReactNode } from 'react';

export interface ListGroupProps {
  readonly title: ReactNode;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ListGroup({ title, children }: ListGroupProps): JSX.Element {
  return (
    <li data-list-group="" className="border-b border-line last:border-b-0">
      <h2
        data-divider=""
        className="sticky top-0 z-10 flex items-center gap-2 m-0 -mb-px px-3 py-2 border-b border-line bg-sunk text-label text-ink-muted"
      >
        {title}
      </h2>
      <ul className="m-0 p-0 list-none">{children}</ul>
    </li>
  );
}
