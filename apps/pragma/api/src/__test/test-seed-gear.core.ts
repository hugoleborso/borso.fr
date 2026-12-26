import type { GearStatus } from '@domain/gear-status.core';
import type { StageObject } from '@domain/stage-plot.core';

export interface SeedGearItem {
  readonly id: string;
  readonly label: string;
  readonly status: GearStatus;
  readonly holderFirstName: string | null;
  readonly stageObject?: StageObject;
}

export const SEED_GEAR_ITEMS: readonly SeedGearItem[] = [
  {
    id: '7ea40000-0000-4000-8000-000000000001',
    label: 'Multiprise',
    status: 'to_find',
    holderFirstName: null,
  },
  {
    id: '7ea40000-0000-4000-8000-000000000002',
    label: 'Sono',
    status: 'asked_of_venue',
    holderFirstName: null,
    stageObject: 'left-speaker',
  },
  {
    id: '7ea40000-0000-4000-8000-000000000003',
    label: 'Ampli basse',
    status: 'have',
    holderFirstName: 'Marc',
  },
  {
    id: '7ea40000-0000-4000-8000-000000000004',
    label: 'Caisse claire',
    status: 'have',
    holderFirstName: 'Hugo',
    stageObject: 'snare-drum',
  },
];

// @FollowsBlueprint core-projection
export function selectSeedGearHolding(
  item: SeedGearItem,
  memberIdByName: ReadonlyMap<string, string>,
): { readonly status: GearStatus; readonly memberId: string | null } {
  if (item.holderFirstName === null) return { status: item.status, memberId: null };
  const memberId = memberIdByName.get(item.holderFirstName);
  if (memberId === undefined) throw new Error('the seeded gear names no seeded member');
  return { status: item.status, memberId };
}
