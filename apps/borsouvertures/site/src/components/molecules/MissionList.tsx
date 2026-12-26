import type { ReactNode } from 'react';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';

interface MissionListProps {
  title: string;
  children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function MissionList({ title, children }: MissionListProps) {
  return (
    <section className="flex flex-col gap-2 short:gap-1 tight:gap-0 sideways:contents">
      <DisplayTitle text={title} size="section" />
      <ol className="flex flex-col sideways:col-start-2 sideways:row-start-2 sideways:row-span-2">
        {children}
      </ol>
    </section>
  );
}
