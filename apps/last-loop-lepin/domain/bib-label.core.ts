import { type RegistrationKind, RELAY_BIB_OFFSET } from './registration-limits.core';

const BIB_TEXT_BY_KIND = {
  solo: (bib: number) => `${bib}`,
  relay: (bib: number) => `R${bib - RELAY_BIB_OFFSET}`,
} as const satisfies Readonly<Record<RegistrationKind, (bib: number) => string>>;

const BIB_LABEL_BY_KIND = {
  solo: (bib: number) => `#${bib}`,
  relay: BIB_TEXT_BY_KIND.relay,
} as const satisfies Readonly<Record<RegistrationKind, (bib: number) => string>>;

// @FollowsBlueprint core-lookup-table
export function buildBibLabel(bib: number, kind: RegistrationKind): string {
  return BIB_LABEL_BY_KIND[kind](bib);
}

export function selectBibKind(bib: number): RegistrationKind {
  return bib > RELAY_BIB_OFFSET ? 'relay' : 'solo';
}

export function buildRunnerBibLabel(bib: number): string {
  return buildBibLabel(bib, selectBibKind(bib));
}

export function buildBibText(bib: number): string {
  return BIB_TEXT_BY_KIND[selectBibKind(bib)](bib);
}
