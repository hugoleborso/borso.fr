import type { ReactNode } from 'react';

interface PanelProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Panel({ children }: PanelProps) {
  return (
    <div className="flex flex-auto flex-col gap-(--panel-gap) bg-paper px-5 py-(--panel-padding)">
      {children}
    </div>
  );
}
