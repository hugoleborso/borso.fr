import type { ReactNode } from 'react';

export type ActionBarPlace = 'inline' | 'held' | 'held-upright';

interface ActionBarLook {
  room: string;
  frame: string;
  bar: string;
}

const ROOM_CLASS =
  'shrink-0 h-[calc(var(--spacing-action-bar)-2rem)] shorter:h-[calc(var(--spacing-action-bar)-1rem)]';

const FRAME_CLASS = 'absolute inset-x-0 z-10 bottom-tab-bar ';

const BAR_CLASS =
  'flex empty:hidden gap-3 px-4 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))] bg-page ' +
  '[&>*]:flex-1 roomy:[&>*]:flex-none ';

const HELD_BAR_CLASS =
  BAR_CLASS +
  'roomy:max-lg:px-[max(1.5rem,calc(50%-18rem))] lg:pr-6 lg:pl-[max(1.5rem,calc(50vw-30.5rem))]';

const LOOK_BY_PLACE: Record<ActionBarPlace, ActionBarLook> = {
  inline: {
    room: ROOM_CLASS + ' roomy:hidden',
    frame: FRAME_CLASS + 'roomy:static',
    bar: BAR_CLASS + 'roomy:p-0 roomy:bg-transparent',
  },
  held: {
    room: ROOM_CLASS,
    frame: FRAME_CLASS,
    bar: HELD_BAR_CLASS,
  },
  'held-upright': {
    room: ROOM_CLASS + ' sideways:hidden',
    frame: FRAME_CLASS + 'sideways:static',
    bar: HELD_BAR_CLASS + ' sideways:p-0 sideways:bg-transparent',
  },
};

interface ActionBarProps {
  place?: ActionBarPlace;
  children: ReactNode;
}

// @FollowsBlueprint ref-callback-browser-api
function stopBesideTheScrollbar(frame: HTMLElement | null): (() => void) | undefined {
  const shell = frame?.closest<HTMLElement>('[data-app-scroll]');
  if (!frame || !shell) return undefined;
  const observer = new ResizeObserver(() => {
    frame.style.setProperty('right', `${String(shell.offsetWidth - shell.clientWidth)}px`);
  });
  observer.observe(shell);
  return () => observer.disconnect();
}

// @FollowsBlueprint atom-lookup-variants
export function ActionBar({ place = 'inline', children }: ActionBarProps) {
  const look = LOOK_BY_PLACE[place];
  return (
    <>
      <div aria-hidden="true" className={look.room} />
      <div ref={stopBesideTheScrollbar} className={look.frame}>
        <div className={look.bar}>{children}</div>
      </div>
    </>
  );
}
