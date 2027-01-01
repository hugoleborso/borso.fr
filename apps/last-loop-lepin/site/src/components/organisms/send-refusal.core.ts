import {
  type AdminErrorKey,
  type AdminErrorMessage,
  buildMessage,
  type Refusal,
  selectCauseKey,
  type SendSubject,
} from './admin-errors.core';
import { selectRegistrationErrorKey } from './registration-status.core';

export type SelectReason = (error: unknown) => AdminErrorKey;

export function selectSendReason(error: unknown): AdminErrorKey {
  return selectCauseKey(error) ?? selectRegistrationErrorKey(error);
}

function describeRefusals(refusals: readonly Refusal[]): AdminErrorMessage | null {
  const [first] = refusals;
  if (first === undefined) return null;
  const isReasonShared = refusals.every(({ reason }) => reason === first.reason);
  return {
    ...buildMessage(isReasonShared ? first.reason : 'registration.error.generic'),
    about: [...new Set(refusals.map(({ name }) => name))],
    refusals,
  };
}

// @FollowsBlueprint core-error-to-key
export function buildRefusal(
  error: unknown,
  { fact, name }: SendSubject,
  selectReason: SelectReason,
): Refusal {
  return { fact, name, reason: selectReason(error) };
}

function listOtherRefusals(
  shown: AdminErrorMessage | null,
  fact: SendSubject['fact'],
): readonly Refusal[] {
  return (shown?.refusals ?? []).filter((refusal) => refusal.fact !== fact);
}

export function dropRefusal(
  shown: AdminErrorMessage | null,
  fact: SendSubject['fact'],
): AdminErrorMessage | null {
  if (shown?.refusals === undefined) return shown;
  return describeRefusals(listOtherRefusals(shown, fact));
}

export function joinRefusal(
  shown: AdminErrorMessage | null,
  refusal: Refusal,
): AdminErrorMessage | null {
  return describeRefusals([...listOtherRefusals(shown, refusal.fact), refusal]);
}

const REASONS_THAT_ASK_TO_TRY_AGAIN: ReadonlySet<AdminErrorKey> = new Set<AdminErrorKey>([
  'self-punch.no-connection',
  'self-punch.interrupted',
  'registration.error.generic',
  'follow.failed',
  'admin.password-reset.failed',
]);

export function selectRefusalsStillToRetry(
  shown: AdminErrorMessage | null,
  sentFact: SendSubject['fact'],
): AdminErrorMessage | null {
  return describeRefusals(
    listOtherRefusals(shown, sentFact).filter(({ reason }) =>
      REASONS_THAT_ASK_TO_TRY_AGAIN.has(reason),
    ),
  );
}

const LONGEST_LIST_OF_CHANGED_NAMES = 40;
const NAME_SEPARATOR = ', ';

export function selectShownNames(names: readonly string[]): string {
  const [first = '', ...others] = names;
  let shown = first;
  let hiddenCount = others.length;
  for (const name of others) {
    const longer = `${shown}${NAME_SEPARATOR}${name}`;
    if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;
    shown = longer;
    hiddenCount -= 1;
  }
  return hiddenCount === 0 ? shown : `${shown} +${hiddenCount}`;
}
