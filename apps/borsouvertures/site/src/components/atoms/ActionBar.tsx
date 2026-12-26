import type { ReactNode } from 'react';

export type ActionBarPlace = 'inline' | 'held' | 'held-upright';

interface ActionBarLook {
  room: string;
  bar: string;
}

const ROOM_CLASS = 'shrink-0 h-[calc(var(--spacing-action-bar)-2rem)]';

const BAR_CLASS =
  'absolute inset-x-0 z-10 bottom-tab-bar flex empty:hidden gap-3 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] bg-page ' +
  '[&>*]:flex-1 roomy:[&>*]:flex-none ';

const HELD_BAR_CLASS =
  BAR_CLASS +
  'roomy:inset-x-auto roomy:px-0 roomy:w-[min(36rem,calc(100%-3rem))] lg:w-[min(61rem,calc(100%-3rem))]';

const LOOK_BY_PLACE: Record<ActionBarPlace, ActionBarLook> = {
  inline: {
    room: ROOM_CLASS + ' roomy:hidden',
    bar: BAR_CLASS + 'roomy:static roomy:p-0 roomy:bg-transparent',
  },
  held: {
    room: ROOM_CLASS,
    bar: HELD_BAR_CLASS,
  },
  'held-upright': {
    room: ROOM_CLASS + ' sideways:hidden',
    bar: HELD_BAR_CLASS + ' sideways:static sideways:p-0 sideways:bg-transparent',
  },
};

interface ActionBarProps {
  place?: ActionBarPlace;
  children: ReactNode;
}

// @FollowsBlueprint atom-lookup-variants
export function ActionBar({ place = 'inline', children }: ActionBarProps) {
  const look = LOOK_BY_PLACE[place];
  return (
    <>
      <div aria-hidden="true" className={look.room} />
      <div className={look.bar}>{children}</div>
    </>
  );
}
