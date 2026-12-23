import type { init } from '@sentry/aws-serverless';
import { describeFailedQuery } from './failed-query.core';

type ReportingOptions = NonNullable<Parameters<typeof init>[0]>;
type BeforeSend = NonNullable<ReportingOptions['beforeSend']>;

export type SentError = Parameters<BeforeSend>[0];
export type SentErrorHint = Parameters<BeforeSend>[1];

const FAILED_QUERY_TYPE = 'FailedQuery';

// @FollowsBlueprint core-decision
export function redactFailedQuery(event: SentError, hint: SentErrorHint): SentError {
  const description = describeFailedQuery(hint.originalException);
  if (description === null) return event;
  const reported = event.exception?.values?.at(-1);
  return {
    ...event,
    exception: { values: [{ ...reported, type: FAILED_QUERY_TYPE, value: description }] },
  };
}
