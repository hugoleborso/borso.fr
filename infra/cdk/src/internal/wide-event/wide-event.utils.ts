export type WideEventValue = string | number | boolean | readonly string[];
export type WideEventFields = Readonly<Record<string, WideEventValue | undefined>>;

const NON_ERROR_TYPE = 'NonErrorThrown';

export interface FinishedInvocation {
  readonly serviceName: string;
  readonly functionName: string | undefined;
  readonly durationMilliseconds: number;
  readonly fields: WideEventFields;
}

function selectCode(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const code: unknown = Reflect.get(value, 'code');
  return typeof code === 'string' ? code : undefined;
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

// @FollowsBlueprint utils-pure-module
export function buildFailureFields(thrown: unknown): WideEventFields {
  if (thrown instanceof Error) {
    return {
      outcome: 'failed',
      'error.type': thrown.name,
      'error.code': selectCode(thrown) ?? selectCode(thrown.cause),
      'error.stack': selectStackFrames(thrown),
    };
  }
  return { outcome: 'failed', 'error.type': NON_ERROR_TYPE };
}

export function serializeInvocation(invocation: FinishedInvocation): string {
  const line = JSON.stringify({
    'service.name': invocation.serviceName,
    'service.function': invocation.functionName,
    'event.kind': 'lambda',
    duration_ms: invocation.durationMilliseconds,
    outcome: 'success',
    ...invocation.fields,
  });
  return `${line}\n`;
}
