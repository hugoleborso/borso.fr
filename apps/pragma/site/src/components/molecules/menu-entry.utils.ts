import { NEW_TAB_ATTRIBUTES } from '../atoms/new-tab.utils';
import type { MenuEntry } from './Menu';

export interface MenuEntryTarget {
  readonly onAction?: () => void;
  readonly href?: string;
  readonly target?: string;
  readonly rel?: string;
  readonly isDisabled?: true;
}

// @FollowsBlueprint utils-pure-module
export function readMenuEntryTarget(entry: MenuEntry): MenuEntryTarget {
  if ('hint' in entry) return { isDisabled: true };
  if (!('href' in entry)) return { onAction: entry.onSelect };
  return entry.opensInNewTab ? { href: entry.href, ...NEW_TAB_ATTRIBUTES } : { href: entry.href };
}
