import type { ProofAccess } from '@domain/competition.types';

const ROWS_BY_PROOF = { none: 0, 'admins-only': 1, visible: 3 } as const satisfies Readonly<
  Record<ProofAccess, number>
>;
const ROW_PIXELS = 108;
const REFUSED_LABEL_PIXELS = 48;
const REASON_LINE_PIXELS = 21;
const REASON_LINE_LETTERS = 40;
const DECLARE_AGAIN_PIXELS = 64;

const LEAD_ROWS = 5;

interface CardFacts {
  readonly proof: ProofAccess;
  readonly isRefused: boolean;
  readonly refusalReason?: string | undefined;
}

interface CardPlace {
  readonly isLead: boolean;
  readonly canDeclareAgain: boolean;
}

function countRefusalRows(reason: string | undefined, canDeclareAgain: boolean): number {
  const reasonLines = Math.ceil((reason?.length ?? 0) / REASON_LINE_LETTERS);
  const reasonPixels = reasonLines * REASON_LINE_PIXELS;
  const buttonPixels = canDeclareAgain ? DECLARE_AGAIN_PIXELS : 0;
  return Math.ceil((REFUSED_LABEL_PIXELS + reasonPixels + buttonPixels) / ROW_PIXELS);
}

// @FollowsBlueprint core-view-projection
export function selectCardHeight(success: CardFacts, place: CardPlace): number {
  if (place.isLead) return LEAD_ROWS;
  const refusalRows = success.isRefused
    ? countRefusalRows(success.refusalReason, place.canDeclareAgain)
    : 0;
  return 1 + ROWS_BY_PROOF[success.proof] + refusalRows;
}
