import type { RegistrationKind } from './registration-limits.core';

export type PriceCentsByKind = Readonly<Record<RegistrationKind, number | null>>;

// @FollowsBlueprint core-lookup-table
export function buildAmountDueCents(
  kind: RegistrationKind,
  priceCentsByKind: PriceCentsByKind,
): number | null {
  return priceCentsByKind[kind];
}
