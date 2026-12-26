import type { ReactNode } from 'react';

interface StageActionsProps {
  children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function StageActions({ children }: StageActionsProps) {
  return <div className="flex gap-3 shrink-0 mt-auto [&>*]:flex-1">{children}</div>;
}
