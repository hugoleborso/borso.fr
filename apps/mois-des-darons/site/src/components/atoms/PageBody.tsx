import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface PageBodyProps {
  readonly ground?: 'paper' | 'cream';
  readonly children: ReactNode;
}

// @FollowsBlueprint atom-plain
export function PageBody({ ground = 'paper', children }: PageBodyProps) {
  return (
    <div
      className={clsx(
        'mx-auto flex min-h-0 w-full max-w-360 flex-auto flex-col lg:px-10 lg:pb-8',
        ground === 'cream' ? 'surface-cream' : null,
      )}
    >
      {children}
    </div>
  );
}
