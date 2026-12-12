import type { NavigationItemState } from '../../routes/route.core';

export const NAVIGATION_LIST_CLASS =
  '-mx-6 flex gap-2 overflow-x-auto px-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden';

export const NAVIGATION_ITEM_CLASS =
  'inline-flex shrink-0 items-center whitespace-nowrap min-h-11 px-3.5 py-2 border-2 border-ink font-mono text-[12px] font-semibold uppercase tracking-[1px]';

export const NAVIGATION_ITEM_CLASS_BY_STATE: Readonly<Record<NavigationItemState, string>> = {
  active: 'bg-accent text-accent-ink',
  inactive: 'bg-card text-ink',
};
