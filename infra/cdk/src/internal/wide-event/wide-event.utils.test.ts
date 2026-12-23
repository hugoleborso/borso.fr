import { describe, expect, it } from 'vitest';
import { buildFailureFields, serializeInvocation } from './wide-event.utils.js';

// @FollowsBlueprint test-pure-unit
describe('buildFailureFields', () => {
  it('carries the type, the message and the stack of an error', () => {
    const failure = new TypeError('no cluster');
    failure.stack = 'TypeError: no cluster\n    at index.ts:1';

    expect(buildFailureFields(failure)).toStrictEqual({
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.message': 'no cluster',
      'error.stack': 'TypeError: no cluster\n    at index.ts:1',
    });
  });

  it('describes a thrown value that is no error by its text', () => {
    expect(buildFailureFields('gone')).toStrictEqual({
      outcome: 'failed',
      'error.type': 'NonErrorThrown',
      'error.message': 'gone',
    });
  });
});

describe('serializeInvocation', () => {
  const invocation = {
    serviceName: 'migration-runner',
    functionName: 'pragma-prod-migrations',
    durationMilliseconds: 41,
  };

  it('writes one JSON line, a success unless a field says otherwise', () => {
    const line = serializeInvocation({ ...invocation, fields: { 'migration.schema': 'prod' } });

    expect(line.endsWith('}\n')).toBe(true);
    expect(JSON.parse(line)).toStrictEqual({
      'service.name': 'migration-runner',
      'service.function': 'pragma-prod-migrations',
      'event.kind': 'lambda',
      duration_ms: 41,
      outcome: 'success',
      'migration.schema': 'prod',
    });
  });

  it('lets the outcome added by the work win', () => {
    const line = serializeInvocation({ ...invocation, fields: { outcome: 'refused' } });

    expect(JSON.parse(line)).toMatchObject({ outcome: 'refused' });
  });
});
