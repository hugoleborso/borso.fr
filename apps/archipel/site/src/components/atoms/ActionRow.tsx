import type { ReactNode } from 'react';

interface ActionRowProps {
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ActionRow({ children }: ActionRowProps) {
  return (
    <div data-action-row className="mt-auto flex shrink-0 items-start gap-2">
      {children}
    </div>
  );
}
