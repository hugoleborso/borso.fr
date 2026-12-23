import type { JSX, ReactNode } from 'react';
import { Card } from '../atoms/Card';
import { ScrollingList } from '../atoms/ScrollingList';

export interface ListCardProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ListCard({ children }: ListCardProps): JSX.Element {
  return (
    <Card padding="none" className="flex flex-col min-h-0 overflow-hidden">
      <ScrollingList className="[&>li:not([data-divider])]:px-1">{children}</ScrollingList>
    </Card>
  );
}
