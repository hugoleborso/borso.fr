import type { ReactNode } from 'react';

interface ParchmentPanelProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ParchmentPanel({ children }: ParchmentPanelProps) {
  return (
    <section className="bg-parchment rounded-panel shadow-panel flex w-full max-w-sm flex-col gap-3 p-6 text-center">
      {children}
    </section>
  );
}
