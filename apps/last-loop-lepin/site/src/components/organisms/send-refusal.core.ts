import {
  type AdminErrorKey,
  type AdminErrorMessage,
  buildMessage,
  selectCauseKey,
} from './admin-errors.core';
import { selectRegistrationErrorKey } from './registration-status.core';

export type SelectReason = (error: unknown) => AdminErrorKey;

export function selectSendReason(error: unknown): AdminErrorKey {
  return selectCauseKey(error) ?? selectRegistrationErrorKey(error);
}

export function nameFailure(
  failure: AdminErrorMessage | null,
  about: string,
): AdminErrorMessage | null {
  return failure === null ? null : { ...failure, about: [about] };
}

// @FollowsBlueprint core-error-to-key
export function buildRefusal(
  error: unknown,
  about: string,
  selectReason: SelectReason,
): AdminErrorMessage {
  return { ...buildMessage(selectReason(error)), about: [about] };
}

export function joinRefusals(
  shown: AdminErrorMessage | null,
  refusal: AdminErrorMessage,
): AdminErrorMessage {
  if (shown?.about === undefined || refusal.about === undefined) return refusal;
  const reason = shown.key === refusal.key ? refusal : buildMessage('registration.error.generic');
  return { ...reason, about: [...new Set([...shown.about, ...refusal.about])] };
}

export function joinNamedFailure(
  shown: AdminErrorMessage | null,
  failure: AdminErrorMessage | null,
): AdminErrorMessage | null {
  return failure === null ? null : joinRefusals(shown, failure);
}

const REASONS_THAT_ASK_TO_TRY_AGAIN: ReadonlySet<AdminErrorKey> = new Set<AdminErrorKey>([
  'self-punch.no-connection',
  'registration.error.generic',
  'follow.failed',
]);

export function selectRefusalsStillToRetry(
  shown: AdminErrorMessage | null,
  sentAbout: string,
): AdminErrorMessage | null {
  if (shown?.about === undefined) return null;
  if (!REASONS_THAT_ASK_TO_TRY_AGAIN.has(shown.key)) return null;
  const about = shown.about.filter((name) => name !== sentAbout);
  return about.length === 0 ? null : { ...shown, about };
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
