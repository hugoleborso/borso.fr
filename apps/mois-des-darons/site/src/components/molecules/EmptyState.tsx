import type { ReactNode } from 'react';
import { Icon, type IconName } from '../atoms/Icon';
import { PaperPanel } from '../atoms/PaperPanel';

interface EmptyStateProps {
  readonly icon: IconName;
  readonly title: string;
  readonly children?: ReactNode;
}

const PAINTED_OUTLINE_WIDTH = 0.8;

// @FollowsBlueprint molecule-presentational
export function EmptyState({ icon, title, children }: EmptyStateProps) {
  return (
    <div className="my-auto flex flex-col items-center gap-6 py-6 text-center">
      <span className="relative inline-flex pt-3 text-bottle">
        <span
          aria-hidden="true"
          className="absolute top-0 left-1/2 size-4 -translate-x-1/2 rounded-full bg-line-strong shadow-peg"
        />
        <Icon
          name={icon}
          className="size-32 [stroke-dasharray:1.4_1]"
          strokeWidth={PAINTED_OUTLINE_WIDTH}
        />
      </span>
      <PaperPanel>
        <div className="flex max-w-xs flex-col items-center gap-4 px-2">
          <p className="text-lg leading-snug font-semibold text-balance">{title}</p>
          {children}
        </div>
      </PaperPanel>
    </div>
  );
}
