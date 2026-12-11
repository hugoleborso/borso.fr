import { type RegistrationKind, RELAY_BIB_OFFSET } from './registration-limits.core';

const BIB_LABEL_BY_KIND = {
  solo: (bib: number) => `#${bib}`,
  relay: (bib: number) => `R${bib - RELAY_BIB_OFFSET}`,
} as const satisfies Readonly<Record<RegistrationKind, (bib: number) => string>>;

// @FollowsBlueprint core-lookup-table
export function buildBibLabel(bib: number, kind: RegistrationKind): string {
  return BIB_LABEL_BY_KIND[kind](bib);
}
