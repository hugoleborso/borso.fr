import { clsx } from 'clsx';
import type { ReactNode } from 'react';

interface PegboardPageProps {
  readonly children: ReactNode;
  readonly hasRail?: boolean;
  readonly isBusy?: boolean;
}

// @FollowsBlueprint atom-plain
export function PegboardPage({ children, hasRail = false, isBusy = false }: PegboardPageProps) {
  return (
    <div aria-busy={isBusy} className="min-h-svh bg-pegboard">
      <main
        className={clsx(
          'mx-auto flex min-h-svh w-full max-w-lg flex-col px-4 pt-safe',
          hasRail ? 'pb-rail' : 'pb-safe',
        )}
      >
        {children}
      </main>
    </div>
  );
}
