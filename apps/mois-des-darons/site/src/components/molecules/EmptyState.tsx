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
    <div className="m-auto flex max-w-xs flex-col items-center gap-[calc(1.25rem-var(--shell-shortage)*0.06)] px-5 py-[max(1rem,min(2rem-var(--shell-shortage)*0.6,var(--screen-height)*0.045))] text-center">
      <Icon
        name={icon}
        className="size-[calc(5rem-var(--shell-shortage)*0.25)]"
        strokeWidth={OUTLINE_WIDTH}
      />
      <p className="font-display text-[length:calc(1.875rem-var(--shell-shortage)*0.04)] leading-tight text-balance uppercase">
        {title}
      </p>
      {children}
    </div>
  );
}
