import type { RegistrationKind } from './registration-limits.core';

const BIB_PRICES_DUE_BY_KIND = {
  solo: 1,
  relay: 1,
} as const satisfies Readonly<Record<RegistrationKind, number>>;

// @FollowsBlueprint core-lookup-table
export function buildAmountDueCents(kind: RegistrationKind, bibPriceCents: number): number {
  return bibPriceCents * BIB_PRICES_DUE_BY_KIND[kind];
}
