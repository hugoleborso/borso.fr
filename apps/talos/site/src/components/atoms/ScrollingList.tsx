import type { HTMLAttributes, JSX } from 'react';
import { composeClassName } from './class-name.utils';

// @FollowsBlueprint atom-plain
export function ScrollingList({
  className,
  ...rest
}: HTMLAttributes<HTMLUListElement>): JSX.Element {
  return (
    <ul
      className={composeClassName(
        // eslint-disable-next-line borso/no-vertical-scroll-container -- this <ul> is the one list of its screen or sheet: todos, days, proposals, drafts, pages or links.
        'min-h-0 m-0 p-0 list-none overflow-y-auto overscroll-contain [@media(max-height:33.625rem)]:overscroll-auto',
        className,
      )}
      {...rest}
    />
  );
}
