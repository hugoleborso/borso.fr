import type { ComponentProps, JSX } from 'react';

export interface ScrollFrameProps extends ComponentProps<'div'> {
  readonly isMovedByPage?: boolean;
  readonly isSideways?: boolean;
}

// @FollowsBlueprint atom-scroll-list
export function ScrollFrame({
  isMovedByPage = false,
  isSideways = false,
  ...frame
}: ScrollFrameProps): JSX.Element {
  return (
    <div
      data-scrolls="list"
      data-scrolls-with-page={isMovedByPage ? true : undefined}
      data-scrolls-sideways={isSideways ? true : undefined}
      {...frame}
    />
  );
}
