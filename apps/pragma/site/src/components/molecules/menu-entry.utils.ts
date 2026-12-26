import { NEW_TAB_ATTRIBUTES } from '../atoms/new-tab.utils';
import type { MenuEntry } from './Menu';

export interface MenuEntryTarget {
  readonly onAction?: () => void;
  readonly href?: string;
  readonly target?: string;
  readonly rel?: string;
  readonly isDisabled?: true;
}

export function isMenuEntryCutOff(entry: MenuEntry, isOnline: boolean): boolean {
  return !isOnline && 'needsNetwork' in entry && entry.needsNetwork === true;
}

// @FollowsBlueprint utils-pure-module
export function readMenuEntryTarget(entry: MenuEntry, isOnline: boolean): MenuEntryTarget {
  if ('hint' in entry || isMenuEntryCutOff(entry, isOnline)) return { isDisabled: true };
  if (!('href' in entry)) return { onAction: entry.onSelect };
  return entry.opensInNewTab ? { href: entry.href, ...NEW_TAB_ATTRIBUTES } : { href: entry.href };
}
