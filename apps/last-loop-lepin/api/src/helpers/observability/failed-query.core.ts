import { DrizzleQueryError } from 'drizzle-orm';
import { z } from 'zod';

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
