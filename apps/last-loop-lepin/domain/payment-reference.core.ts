export const PAYMENT_REFERENCE_PREFIX = '3L-';
export const PAYMENT_REFERENCE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const PAYMENT_REFERENCE_CODE_LENGTH = 4;

const PAYMENT_REFERENCE_PATTERN = /^3L-[A-HJ-NP-Z2-9]{4}$/;

// @FollowsBlueprint domain-shared-selection
export function buildPaymentReference(randomValues: readonly number[]): string {
  const code = randomValues
    .slice(0, PAYMENT_REFERENCE_CODE_LENGTH)
    .map((value) => PAYMENT_REFERENCE_ALPHABET.charAt(value % PAYMENT_REFERENCE_ALPHABET.length))
    .join('');
  return `${PAYMENT_REFERENCE_PREFIX}${code}`;
}

export function isPaymentReference(candidate: string): boolean {
  return PAYMENT_REFERENCE_PATTERN.test(candidate);
}
