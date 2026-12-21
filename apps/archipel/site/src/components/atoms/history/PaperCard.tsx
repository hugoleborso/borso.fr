import type { ReactNode } from 'react';

interface PaperCardProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function PaperCard({ children }: PaperCardProps) {
  return (
    <section className="bg-parchment border-parchment-edge rounded-panel shadow-panel flex flex-col gap-2 border-[1.5px] p-3">
      {children}
    </section>
  );
}
