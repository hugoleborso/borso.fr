/** @Feature account */

import type { ReactNode } from 'react';
import { EntrancePoster } from './EntrancePoster';

interface EntranceLayoutProps {
  readonly poster?: ReactNode;
  readonly children: ReactNode;
}

// @FollowsBlueprint organism-shell
export function EntranceLayout({ poster = <EntrancePoster />, children }: EntranceLayoutProps) {
  return (
    <main className="flex min-h-svh flex-col px-safe pt-safe lg:grid lg:grid-cols-[minmax(0,1.72fr)_minmax(0,1fr)]">
      {poster}
      <div className="flex flex-auto flex-col bg-paper px-5 pt-[calc(1rem-var(--window-shortage)*0.05)] pb-safe lg:justify-center lg:px-12 lg:py-8">
        <div className="mx-auto flex w-full max-w-lg flex-auto flex-col lg:flex-none">
          {children}
        </div>
      </div>
    </main>
  );
}
