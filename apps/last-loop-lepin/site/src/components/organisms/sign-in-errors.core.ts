import { z } from 'zod';
import { ApiError } from '../../lib/api-error';

export type SignInErrorKey =
  | 'account.error.invalid-token'
  | 'account.error.email-unverified'
  | 'account.error.misconfigured'
  | 'account.error.sign-in-failed';

const deniedBodySchema = z.object({
  reason: z.enum(['invalid-token', 'email-unverified', 'misconfigured']),
});

type DenialReason = z.infer<typeof deniedBodySchema>['reason'];

const KEY_BY_DENIAL_REASON: Readonly<Record<DenialReason, SignInErrorKey>> = {
  'invalid-token': 'account.error.invalid-token',
  'email-unverified': 'account.error.email-unverified',
  misconfigured: 'account.error.misconfigured',
};

// @FollowsBlueprint core-error-to-key
export function selectSignInErrorKey(error: unknown): SignInErrorKey {
  if (!(error instanceof ApiError)) return 'account.error.sign-in-failed';
  const denied = deniedBodySchema.safeParse(error.body);
  if (!denied.success) return 'account.error.sign-in-failed';
  return KEY_BY_DENIAL_REASON[denied.data.reason];
}
