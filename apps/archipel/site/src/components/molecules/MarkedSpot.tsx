import type { ReactNode } from 'react';
import { TargetButton } from '@site/components/atoms/TargetButton';
import { type BoardTarget, keyOfAddress } from '@site/lib/board/board-targets.core';

interface MarkedSpotProps {
  readonly target: BoardTarget | null;
  readonly labelOf: (target: BoardTarget) => string;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function MarkedSpot({ target, labelOf, children }: MarkedSpotProps) {
  if (target === null) return children;
  return (
    <TargetButton label={labelOf(target)} spotKey={keyOfAddress(target.address)}>
      {children}
    </TargetButton>
  );
}
