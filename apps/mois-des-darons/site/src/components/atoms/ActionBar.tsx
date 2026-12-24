import type { ReactNode } from 'react';

interface ActionBarProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ActionBar({ children }: ActionBarProps) {
  return (
    <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2 px-2.5 pb-2.5 lg:flex lg:justify-end lg:px-0 lg:pt-2.5 lg:pb-0">
      {children}
    </div>
  );
}
