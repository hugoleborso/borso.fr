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
        'inline-flex shrink-0 items-center justify-center rounded-full',
        isDashed ? 'border-ink-on-panel border-2 border-dashed' : 'border-ink-on-panel/20 border',
      )}
      style={{ width: size, height: size, backgroundColor: fill, color: ink }}
    >
      {children}
    </span>
  );
}
