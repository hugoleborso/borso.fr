import type { JSX } from 'react';

export interface KindDotProps {
  readonly colorVariable: string;
}

// @FollowsBlueprint atom-plain
export function KindDot({ colorVariable }: KindDotProps): JSX.Element {
  return (
    <span
      aria-hidden="true"
      className="inline-block shrink-0 size-2.5 rounded-full"
      style={{ backgroundColor: `var(${colorVariable})` }}
    />
  );
}
