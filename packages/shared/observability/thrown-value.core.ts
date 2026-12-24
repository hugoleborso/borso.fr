import { describeFailedQuery } from './failed-query.core';

export interface ThrownValueDescription {
  readonly type: string;
  readonly code: string | undefined;
  readonly failedQuery: string | undefined;
  readonly stack: string | undefined;
}

const NON_ERROR_TYPE = 'NonErrorThrown';

function selectCode(thrown: unknown): string | undefined {
  if (typeof thrown !== 'object' || thrown === null || !('code' in thrown)) return undefined;
  return typeof thrown.code === 'string' ? thrown.code : undefined;
}

function selectStackFrames(failure: Error): string | undefined {
  const { message, stack } = failure;
  if (stack === undefined) return undefined;
  const framePattern =
    /^ {4}at (?:[\w$.<>[\] #]+ \()?(?:async )?(?:file:\/\/|node:|\/)\S+:\d+:\d+\)?$/u;
  const headerEnd = stack.includes(message) ? stack.indexOf(message) + message.length : 0;
  const frames = stack
    .slice(headerEnd)
    .split('\n')
    .filter((line) => framePattern.test(line));
  return frames.length === 0 ? undefined : frames.join('\n');
}

// @FollowsBlueprint core-decision
export function describeThrownValue(thrown: unknown): ThrownValueDescription {
  if (thrown instanceof Error) {
    return {
      type: thrown.name,
      code: selectCode(thrown) ?? selectCode(thrown.cause),
      failedQuery: describeFailedQuery(thrown) ?? undefined,
      stack: selectStackFrames(thrown),
    };
  }
  return { type: NON_ERROR_TYPE, code: undefined, failedQuery: undefined, stack: undefined };
}

export function listKnownTexts(text: string | undefined): readonly string[] {
  return text === undefined ? [] : [text];
}

export function buildFailureFields(thrown: unknown): Readonly<Record<string, string>> {
  const { type, code, failedQuery, stack } = describeThrownValue(thrown);
  return {
    outcome: 'failed',
    'error.type': type,
    ...(code === undefined ? {} : { 'error.code': code }),
    ...(failedQuery === undefined ? {} : { 'error.failed_query': failedQuery }),
    ...(stack === undefined ? {} : { 'error.stack': stack }),
  };
}
