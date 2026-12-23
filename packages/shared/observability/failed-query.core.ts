import type { init } from '@sentry/aws-serverless';
import { DrizzleQueryError } from 'drizzle-orm';
import { z } from 'zod';

type ReportingOptions = NonNullable<Parameters<typeof init>[0]>;
type BeforeSend = NonNullable<ReportingOptions['beforeSend']>;

export type SentError = Parameters<BeforeSend>[0];
export type SentErrorHint = Parameters<BeforeSend>[1];

export interface FailedQueryDescription {
  readonly type: string;
  readonly message: string;
}

const FAILED_QUERY_TYPE = 'FailedQuery';
const DRIVER_ERROR_NAME = 'PostgresError';
const MAXIMUM_CAUSES_READ = 5;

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

function describeOwnFailure(error: Error): FailedQueryDescription | null {
  if (error instanceof DrizzleQueryError) {
    return {
      type: FAILED_QUERY_TYPE,
      message: `${describeDriverError(error.cause)}, in: ${error.query}`,
    };
  }
  if (error.name === DRIVER_ERROR_NAME) {
    return { type: FAILED_QUERY_TYPE, message: describeDriverError(error) };
  }
  return null;
}

// @FollowsBlueprint core-decision
export function describeFailedQuery(
  thrown: unknown,
  causesLeft = MAXIMUM_CAUSES_READ,
): FailedQueryDescription | null {
  if (!(thrown instanceof Error) || causesLeft === 0) return null;
  return describeOwnFailure(thrown) ?? describeFailedQuery(thrown.cause, causesLeft - 1);
}

export function describeFailedQueryStack(
  error: Error,
  description: FailedQueryDescription,
): string {
  const frames = error.stack?.split(error.message)[1] ?? '';
  return `${description.type}: ${description.message}${frames}`;
}

// @FollowsBlueprint core-decision
export function redactFailedQuery(event: SentError, hint: SentErrorHint): SentError {
  const description = describeFailedQuery(hint.originalException);
  if (description === null) return event;
  const reported = event.exception?.values?.at(-1);
  return {
    ...event,
    exception: { values: [{ ...reported, type: description.type, value: description.message }] },
  };
}
