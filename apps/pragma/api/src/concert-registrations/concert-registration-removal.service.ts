import { didDeleteRegistrationOfConcert } from './concert-registrations.repository';
import { refuse, type Refused } from './concert-registrations.types';
import { addWideEventFields } from '@borso/shared/observability/wide-event';

export interface RemoveRegistrationParams {
  readonly sessionId: string;
  readonly registrationId: string;
}

export type RemoveRegistrationOutcome = { kind: 'ok' } | Refused;

// @FollowsBlueprint service-orchestration
export async function removeRegistration(
  params: RemoveRegistrationParams,
): Promise<RemoveRegistrationOutcome> {
  addWideEventFields({ 'concert.id': params.sessionId, 'registration.id': params.registrationId });
  const isDeleted = await didDeleteRegistrationOfConcert(params.sessionId, params.registrationId);
  return isDeleted ? { kind: 'ok' } : refuse('unknown-registration');
}
