import type { JSX, ReactNode } from 'react';

export interface BlockLabelProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function BlockLabel({ children }: BlockLabelProps): JSX.Element {
  return (
    <h2 className="flex items-center gap-2 m-0 mb-1.5 text-label text-ink-muted">{children}</h2>
  );
}
