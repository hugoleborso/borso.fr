import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface ColourDiscProps {
  readonly fill: string;
  readonly ink: string;
  readonly size: number;
  readonly isDashed?: boolean;
  readonly children?: ReactNode;
}

// @FollowsBlueprint atom-plain
export function ColourDisc({ fill, ink, size, isDashed = false, children }: ColourDiscProps) {
  return (
    <span
      className={clsx(
        'inline-flex shrink-0 items-center justify-center rounded-full border-2',
        isDashed ? 'border-dashed' : 'border-solid',
        'border-piece-outline',
      )}
      style={{ width: size, height: size, backgroundColor: fill, color: ink }}
    >
      {children}
    </span>
  );
}
