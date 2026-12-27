import type { JSX, ReactNode } from 'react';

export interface BottomActionsProps {
  readonly children: ReactNode;
}

const STRIP_CLASS =
  'pointer-events-none fixed inset-x-0 bottom-[calc(var(--visual-viewport-bottom-gap)+3.5rem+env(safe-area-inset-bottom))] z-30 ' +
  'flex items-center justify-end gap-2 bg-linear-to-t from-paper from-75% to-transparent px-4 pt-5 pb-2 ' +
  '*:pointer-events-auto *:whitespace-normal lg:right-9 lg:bottom-6 lg:left-auto lg:bg-none lg:px-0 lg:pt-0 while-typing:hidden ' +
  'lg:several-children:rounded-sheet lg:several-children:bg-paper lg:several-children:p-2 lg:several-children:shadow-raised';

const ROOM_CLASS =
  'h-16 shrink-0 in-data-fits-screen:h-[calc(8rem+env(safe-area-inset-bottom))] short-phone-with-strip:in-data-fits-screen:h-[calc(7.5rem+env(safe-area-inset-bottom))] lg:h-24 lg:in-data-fits-screen:h-20';

// @FollowsBlueprint atom-plain
export function BottomActions({ children }: BottomActionsProps): JSX.Element {
  return (
    <>
      <div aria-hidden="true" data-bottom-room className={ROOM_CLASS} />
      <div data-bottom-actions className={STRIP_CLASS}>
        {children}
      </div>
    </>
  );
}
