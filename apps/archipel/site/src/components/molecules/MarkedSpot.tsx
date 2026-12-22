import type { ReactNode } from 'react';
import { TargetButton } from '@site/components/atoms/TargetButton';
import type { BoardTarget } from '@site/lib/board/board-targets.core';

interface MarkedSpotProps {
  readonly target: BoardTarget | null;
  readonly labelOf: (target: BoardTarget) => string;
  readonly onActivate: (target: BoardTarget) => void;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function MarkedSpot({ target, labelOf, onActivate, children }: MarkedSpotProps) {
  if (target === null) return children;
  return (
    <TargetButton label={labelOf(target)} onActivate={() => onActivate(target)}>
      {children}
    </TargetButton>
  );
}
