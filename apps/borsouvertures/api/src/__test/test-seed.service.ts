import { hashOperatorPassword } from '../auth/auth.service';
import { OPERATOR_CREDENTIAL_ID, SIGNING_KEY_ID } from '../auth/operator-session.core';
import { storeReviewEventsWithin } from '../review-events/review-events.service';
import {
  buildFixtureReviewEvents,
  FIXTURE_FIRST_SESSION_EPOCH,
  FIXTURE_OPERATOR_PASSWORD,
  FIXTURE_SIGNING_KEY,
} from './test-seed-fixture.core';
import {
  insertOperatorCredentialUnlessStored,
  insertSigningKeyUnlessStored,
  runInOneSeedTransaction,
} from './test-seed.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export interface SeedSummary {
  readonly operatorPassword: string;
  readonly reviewEvents: number;
}

// @FollowsBlueprint service-orchestration
export async function seedPreviewFixture(now: Date): Promise<SeedSummary> {
  const passwordHash = await hashOperatorPassword(FIXTURE_OPERATOR_PASSWORD);
  const reviewEvents = buildFixtureReviewEvents(now);
  await runInOneSeedTransaction(async (executor) => {
    await insertSigningKeyUnlessStored(
      { id: SIGNING_KEY_ID, hmacKey: FIXTURE_SIGNING_KEY },
      executor,
    );
    await insertOperatorCredentialUnlessStored(
      {
        id: OPERATOR_CREDENTIAL_ID,
        passwordHash,
        sessionEpoch: FIXTURE_FIRST_SESSION_EPOCH,
        createdAt: now,
      },
      executor,
    );
    await storeReviewEventsWithin(executor, { events: reviewEvents, now });
  });
  addWideEventFields({ 'test_seed.review_events': reviewEvents.length });
  return { operatorPassword: FIXTURE_OPERATOR_PASSWORD, reviewEvents: reviewEvents.length };
}
