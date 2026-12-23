import type { ReactNode } from 'react';
import { Icon, type IconName } from '../atoms/Icon';

interface EmptyStateProps {
  readonly icon: IconName;
  readonly title: string;
  readonly children?: ReactNode;
}

const OUTLINE_WIDTH = 1.6;

// @FollowsBlueprint molecule-presentational
export function EmptyState({ icon, title, children }: EmptyStateProps) {
  return (
    <div className="m-auto flex max-w-xs flex-col items-center gap-5 px-5 py-8 text-center">
      <Icon name={icon} className="size-20" strokeWidth={OUTLINE_WIDTH} />
      <p className="font-display text-3xl leading-tight text-balance uppercase">{title}</p>
      {children}
    </div>
  );
}
