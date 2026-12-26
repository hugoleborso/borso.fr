import type { ReactNode } from 'react';

interface TabPanelProps {
  readonly idPrefix: string;
  readonly value: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function TabPanel({ idPrefix, value, children }: TabPanelProps) {
  return (
    <div
      role="tabpanel"
      id={`${idPrefix}-panel-${value}`}
      aria-labelledby={`${idPrefix}-tab-${value}`}
      className="flex min-h-0 flex-auto flex-col gap-3"
    >
      {children}
    </div>
  );
}
