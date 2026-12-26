import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface ActionRowProps {
  readonly canWrap?: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ActionRow({ children, canWrap = false }: ActionRowProps) {
  return (
    <div
      data-action-row
      className={clsx('mt-auto flex shrink-0 items-start gap-2', { 'narrow:flex-wrap': canWrap })}
    >
      {children}
    </div>
  );
}
