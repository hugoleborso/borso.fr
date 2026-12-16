import type { MenuEntry } from './Menu';

export interface MenuEntryTarget {
  readonly onAction?: () => void;
  readonly href?: string;
  readonly target?: string;
  readonly rel?: string;
}

const NEW_TAB_TARGET: Pick<MenuEntryTarget, 'target' | 'rel'> = {
  target: '_blank',
  rel: 'noreferrer noopener',
};

// @FollowsBlueprint utils-pure-module
export function readMenuEntryTarget(entry: MenuEntry): MenuEntryTarget {
  if (!('href' in entry)) return { onAction: entry.onSelect };
  return entry.opensInNewTab ? { href: entry.href, ...NEW_TAB_TARGET } : { href: entry.href };
}
