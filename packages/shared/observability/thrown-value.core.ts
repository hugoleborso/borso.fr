import { describeFailedQuery, describeFailedQueryStack } from './failed-query.core';

export interface ThrownValueDescription {
  readonly type: string;
  readonly message: string;
  readonly stack: string | undefined;
}

const NON_ERROR_TYPE = 'NonErrorThrown';

// @FollowsBlueprint core-decision
export function describeThrownValue(thrown: unknown): ThrownValueDescription {
  if (thrown instanceof Error) {
    const failedQuery = describeFailedQuery(thrown);
    if (failedQuery !== null) {
      return { ...failedQuery, stack: describeFailedQueryStack(thrown, failedQuery) };
    }
    return { type: thrown.name, message: thrown.message, stack: thrown.stack };
  }
  return { type: NON_ERROR_TYPE, message: String(thrown), stack: undefined };
}

export function buildFailureFields(thrown: unknown): Readonly<Record<string, string>> {
  const { type, message, stack } = describeThrownValue(thrown);
  return {
    outcome: 'failed',
    'error.type': type,
    'error.message': message,
    ...(stack === undefined ? {} : { 'error.stack': stack }),
  };
}
