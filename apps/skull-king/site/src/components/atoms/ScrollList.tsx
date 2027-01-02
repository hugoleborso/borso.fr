import type { ReactNode } from 'react';
import clsx from 'clsx';

export interface ScrollListProps {
  readonly className: string;
  readonly isOrdered?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ScrollList({ className, isOrdered = false, children }: ScrollListProps) {
  const List = isOrdered ? 'ol' : 'ul';
  return (
    <List
      className={clsx(
        // eslint-disable-next-line borso/no-vertical-scroll-container -- holds the one list of its screen: the players of home or of the invitation, the ranking, the bids, the results or the account's games
        'm-0 min-h-28 scroll-py-2 list-none overflow-y-auto outline-none',
        className,
      )}
    >
      {children}
    </List>
  );
}
