import type { RaceEditionDto } from '../../lib/race.types';
import type { NavigationItemState } from '../../routes/route.core';

export type AdminTabName =
  | 'setup'
  | 'config'
  | 'registrations'
  | 'runners'
  | 'punch'
  | 'did-not-finish'
  | 'corrections';

export type EditionPanelTab = Exclude<AdminTabName, 'setup'>;

export interface AdminTab {
  readonly name: AdminTabName;
  readonly labelKey:
    | 'admin.tab.setup'
    | 'admin.tab.config'
    | 'admin.tab.registrations'
    | 'admin.tab.runners'
    | 'admin.tab.punch'
    | 'admin.tab.did-not-finish'
    | 'admin.tab.corrections';
}

// @FollowsBlueprint data-module
export const ADMIN_TABS: readonly AdminTab[] = [
  { name: 'punch', labelKey: 'admin.tab.punch' },
  { name: 'runners', labelKey: 'admin.tab.runners' },
  { name: 'did-not-finish', labelKey: 'admin.tab.did-not-finish' },
  { name: 'corrections', labelKey: 'admin.tab.corrections' },
  { name: 'registrations', labelKey: 'admin.tab.registrations' },
  { name: 'config', labelKey: 'admin.tab.config' },
  { name: 'setup', labelKey: 'admin.tab.setup' },
];

// @FollowsBlueprint core-view-intent
export function selectOpeningAdminTab(
  edition: Pick<RaceEditionDto, 'status'> | null,
): AdminTabName {
  return edition?.status === 'setup' ? 'registrations' : 'punch';
}

export function selectTabState(currentTab: AdminTabName, tab: AdminTabName): NavigationItemState {
  if (currentTab === tab) return 'active';
  return 'inactive';
}

export function isTabBlockedByMissingEdition(tab: AdminTabName, hasEdition: boolean): boolean {
  if (hasEdition) return false;
  return tab !== 'setup';
}

export function isPasswordResetAlone(tab: AdminTabName, hasEdition: boolean): boolean {
  return tab === 'registrations' && !hasEdition;
}

export function isRaceOverInPractice(totalRunners: number, runnersInRace: number): boolean {
  if (totalRunners === 0) return false;
  return runnersInRace === 0;
}

// @FollowsBlueprint core-view-intent
export function selectEditionPanelTab(tab: AdminTabName): EditionPanelTab | null {
  if (tab === 'setup') return null;
  return tab;
}

export function selectEditionNeedingFinish(
  edition: RaceEditionDto | null,
  totalRunners: number,
  runnersInRace: number,
): RaceEditionDto | null {
  if (edition === null) return null;
  if (edition.status !== 'live') return null;
  if (!isRaceOverInPractice(totalRunners, runnersInRace)) return null;
  return edition;
}

export function selectOrganisedEditionSlug(
  edition: Pick<RaceEditionDto, 'slug'> | null,
  isOrganiser: boolean,
): string {
  if (edition === null || !isOrganiser) return '';
  return edition.slug;
}

const TABS_READING_STANDINGS: ReadonlySet<EditionPanelTab> = new Set(['punch', 'did-not-finish']);

export function isPanelRead(tab: EditionPanelTab, areStandingsRead: boolean): boolean {
  return areStandingsRead || !TABS_READING_STANDINGS.has(tab);
}
