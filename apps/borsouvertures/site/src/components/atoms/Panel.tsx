import type { ReactNode } from 'react';
import { DisplayTitle } from './DisplayTitle';

interface PanelProps {
  title: string;
  children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function Panel({ title, children }: PanelProps) {
  return (
    <section className="flex flex-col gap-3 pt-1">
      <DisplayTitle text={title} size="section" />
      {children}
    </section>
  );
}
