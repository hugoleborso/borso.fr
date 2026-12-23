export type WideEventValue = string | number | boolean | readonly string[];
export type WideEventFields = Readonly<Record<string, WideEventValue | undefined>>;

const NON_ERROR_TYPE = 'NonErrorThrown';

export interface FinishedInvocation {
  readonly serviceName: string;
  readonly functionName: string | undefined;
  readonly durationMilliseconds: number;
  readonly fields: WideEventFields;
}

// @FollowsBlueprint utils-pure-module
export function buildFailureFields(thrown: unknown): WideEventFields {
  if (thrown instanceof Error) {
    return {
      outcome: 'failed',
      'error.type': thrown.name,
      'error.message': thrown.message,
      'error.stack': thrown.stack,
    };
  }
  return { outcome: 'failed', 'error.type': NON_ERROR_TYPE, 'error.message': String(thrown) };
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
