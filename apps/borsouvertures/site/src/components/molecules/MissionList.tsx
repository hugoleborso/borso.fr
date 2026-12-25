import type { ReactNode } from 'react';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';

interface MissionListProps {
  title: string;
  children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function MissionList({ title, children }: MissionListProps) {
  return (
    <section className="flex flex-col gap-2 short:gap-1 shorter:gap-0">
      <DisplayTitle text={title} size="section" />
      <ol className="flex flex-col">{children}</ol>
    </section>
  );
}
