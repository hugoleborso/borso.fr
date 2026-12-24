import type { ComponentProps, JSX } from 'react';

export interface ReadingTextProps extends ComponentProps<'div'> {
  readonly isSideways?: boolean;
}

// @FollowsBlueprint atom-plain
export function ReadingText({ isSideways = false, ...text }: ReadingTextProps): JSX.Element {
  return (
    <div data-scrolls="text" data-scrolls-sideways={isSideways ? true : undefined} {...text} />
  );
}
