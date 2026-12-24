import type { ProofAccess } from '@domain/competition.types';

const ROWS_BY_PROOF = { none: 0, 'admins-only': 1, visible: 3 } as const satisfies Readonly<
  Record<ProofAccess, number>
>;
const REFUSED_ROWS = 1;
const REFUSED_ROWS_WITH_A_BUTTON = 2;

const LEAD_ROWS = 5;

interface CardFacts {
  readonly proof: ProofAccess;
  readonly isRefused: boolean;
}

interface CardPlace {
  readonly isLead: boolean;
  readonly canDeclareAgain: boolean;
}

// @FollowsBlueprint core-view-projection
export function selectCardHeight(success: CardFacts, place: CardPlace): number {
  if (place.isLead) return LEAD_ROWS;
  const rows = 1 + ROWS_BY_PROOF[success.proof];
  if (!success.isRefused) return rows;
  return rows + (place.canDeclareAgain ? REFUSED_ROWS_WITH_A_BUTTON : REFUSED_ROWS);
}
