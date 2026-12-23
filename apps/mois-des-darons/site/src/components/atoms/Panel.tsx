import type { ReactNode } from 'react';

interface PanelProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Panel({ children }: PanelProps) {
  return <div className="flex flex-auto flex-col gap-3.5 bg-paper px-5 py-4">{children}</div>;
}
