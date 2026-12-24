import type { init } from '@sentry/aws-serverless';
import { DrizzleQueryError } from 'drizzle-orm';
import { z } from 'zod';

type ReportingOptions = NonNullable<Parameters<typeof init>[0]>;
type BeforeSend = NonNullable<ReportingOptions['beforeSend']>;

export type SentError = Parameters<BeforeSend>[0];
export type SentErrorHint = Parameters<BeforeSend>[1];

const FAILED_QUERY_TYPE = 'FailedQuery';
const DRIVER_ERROR_NAME = 'PostgresError';
const MAXIMUM_CAUSES_READ = 5;
const CONSOLE_CATEGORY = 'console';

const driverErrorSchema = z.object({
  name: z.string(),
  code: z.string().optional(),
  table_name: z.string().optional(),
  column_name: z.string().optional(),
  constraint_name: z.string().optional(),
  routine: z.string().optional(),
});

function describeDriverError(error: unknown): string {
  const read = driverErrorSchema.safeParse(error);
  if (!read.success) return 'no driver error';
  const { name, ...facts } = read.data;
  return [name, ...Object.entries(facts).map(([key, value]) => `${key}=${value}`)].join(' ');
}

function describeOwnFailure(error: Error): string | null {
  if (error instanceof DrizzleQueryError) {
    return `${describeDriverError(error.cause)}, in: ${error.query}`;
  }
  if (error.name === DRIVER_ERROR_NAME) {
    return describeDriverError(error);
  }
  return null;
}

// @FollowsBlueprint core-decision
export function describeFailedQuery(
  thrown: unknown,
  causesLeft = MAXIMUM_CAUSES_READ,
): string | null {
  if (!(thrown instanceof Error) || causesLeft === 0) return null;
  return describeOwnFailure(thrown) ?? describeFailedQuery(thrown.cause, causesLeft - 1);
}

function dropConsoleBreadcrumbs(event: SentError): SentError {
  if (event.breadcrumbs === undefined) return event;
  return {
    ...event,
    breadcrumbs: event.breadcrumbs.filter(({ category }) => category !== CONSOLE_CATEGORY),
  };
}

// @FollowsBlueprint core-decision
export function redactErrorEvent(event: SentError, hint: SentErrorHint): SentError {
  const sent = dropConsoleBreadcrumbs(event);
  const description = describeFailedQuery(hint.originalException);
  if (description === null) return sent;
  const reported = sent.exception?.values?.at(-1);
  return {
    ...sent,
    exception: { values: [{ ...reported, type: FAILED_QUERY_TYPE, value: description }] },
  };
}
