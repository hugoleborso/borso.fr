import { clsx } from 'clsx';
import type { ReactNode } from 'react';

export type ScreenEntrance = 'forward' | 'backward' | 'none';

interface ScreenViewProps {
  readonly children: ReactNode;
  readonly entrance: ScreenEntrance;
  readonly surface: 'paper' | 'table';
  readonly hasNavigation?: boolean;
}

const ENTRANCE_CLASS: Readonly<Record<ScreenEntrance, string>> = {
  forward: 'animate-enter-forward',
  backward: 'animate-enter-backward',
  none: '',
};

const SURFACE_CLASS: Readonly<Record<ScreenViewProps['surface'], string>> = {
  // eslint-disable-next-line borso/no-vertical-scroll-container -- holds a phone shorter than 667 px, where a page that fits at 375 by 667 would lose its last button
  paper: 'bg-paper overflow-y-auto',
  table: 'bg-table overflow-hidden',
};

// @FollowsBlueprint atom-lookup-variants
export function ScreenView({
  children,
  entrance,
  surface,
  hasNavigation = false,
}: ScreenViewProps) {
  return (
    <main
      className={clsx(
        'text-ink game-surface fixed inset-0 flex flex-col pt-safe px-safe has-[[data-sheet-reach=screen]]:z-30',
        SURFACE_CLASS[surface],
        ENTRANCE_CLASS[entrance],
        { 'pb-17': hasNavigation },
      )}
    >
      {children}
    </main>
  );
}
