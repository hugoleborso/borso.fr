import type { NavigationItemState } from '../../routes/route.core';

export const NAVIGATION_LIST_CLASS =
  'grid shrink-0 grid-cols-[repeat(4,auto)] max-[374px]:grid-cols-3 gap-1.5 short:gap-y-1 lg:flex';

export const NAVIGATION_ITEM_CLASS =
  'inline-flex min-h-11 min-w-0 items-center justify-center border-2 border-ink px-0.5 font-mono text-[11px] font-semibold uppercase disabled:opacity-60 sm:text-[12px] lg:px-3 lg:tracking-[1px]';

export const NAVIGATION_ITEM_CLASS_BY_STATE: Readonly<Record<NavigationItemState, string>> = {
  active: 'bg-accent text-accent-ink',
  inactive: 'bg-card text-ink',
};
