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
  // eslint-disable-next-line borso/no-vertical-scroll-container -- scrolls the list of the groups screen, and keeps the last button within reach on a phone shorter than 667 px
  paper: 'overflow-y-auto',
  // eslint-disable-next-line borso/no-vertical-scroll-container -- scrolls nothing at 375 by 540 and above, and keeps the hand within reach of a phone held sideways
  table: 'overflow-x-hidden overflow-y-auto',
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
      data-surface={surface}
      className={clsx(
        'peer text-ink game-surface pinned inset-0 flex flex-col pt-safe px-safe has-[[data-sheet]]:z-30 has-[[data-over-sea][open]]:opacity-0!',
        SURFACE_CLASS[surface],
        ENTRANCE_CLASS[entrance],
        { 'pb-17': hasNavigation },
      )}
    >
      {children}
    </main>
  );
}
