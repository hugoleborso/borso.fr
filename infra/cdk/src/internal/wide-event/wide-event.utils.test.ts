import { describe, expect, it } from 'vitest';
import { buildFailureFields, serializeInvocation } from './wide-event.utils.js';

// @FollowsBlueprint test-pure-unit
describe('buildFailureFields', () => {
  const frames = [
    '    at applyMigrations (/var/task/index.js:12:31)',
    '    at async file:///var/task/index.js:7:1',
    '    at node:internal/main:5:2',
  ].join('\n');

  function buildFailure(message: string, properties: object = {}): Error {
    const failure = Object.assign(new Error(message), properties);
    failure.stack = `Error: ${message}\n${frames}`;
    return failure;
  }

  it('carries the type, the code and the frames of an error, never its message', () => {
    expect(buildFailureFields(buildFailure('no cluster', { code: '40001' }))).toStrictEqual({
      outcome: 'failed',
      'error.type': 'Error',
      'error.code': '40001',
      'error.stack': frames,
    });
  });

  it('reads the code of the cause when the error carries none', () => {
    const cause = { code: '22P02' };

    expect(buildFailureFields(buildFailure('no cluster', { cause }))).toMatchObject({
      'error.code': '22P02',
    });
    expect(buildFailureFields(buildFailure('no cluster', { code: 7, cause }))).toMatchObject({
      'error.code': '22P02',
    });
    expect(buildFailureFields(buildFailure('no cluster', { cause: null }))).toMatchObject({
      'error.code': undefined,
    });
  });

  it.each([
    'invalid input syntax for type integer: "ada@example.test"',
    'params: hi\n    at 12 rue des Lilas, ada@example.test',
    'params: hi\n    at ada (/home/ada:1:1)',
  ])('keeps nothing of a message that quotes a value: %s', (message) => {
    expect(buildFailureFields(buildFailure(message))).toMatchObject({ 'error.stack': frames });
  });

  it('keeps only whole frames of a stack that no longer holds the message', () => {
    const failure = buildFailure('first\n    at 12 rue des Lilas, ada@example.test');
    failure.message = 'renamed';
    failure.stack = `${failure.stack ?? ''}\n    at Ada (/home/ada:1:1) lives here\nhi    at /a:1:1`;

    expect(buildFailureFields(failure)).toMatchObject({ 'error.stack': frames });
  });

  it('leaves the stack out when it holds no frame', () => {
    const failure = new Error('gone');
    failure.stack = 'Error: gone';

    expect(buildFailureFields(failure)).toMatchObject({ 'error.stack': undefined });
  });

  it('keeps an error with no stack without one', () => {
    const failure = new Error('gone');
    delete failure.stack;

    expect(buildFailureFields(failure)).toMatchObject({ 'error.stack': undefined });
  });

  it('describes a thrown value that is no error by that fact alone, never its text', () => {
    expect(buildFailureFields('ada@example.test')).toStrictEqual({
      outcome: 'failed',
      'error.type': 'NonErrorThrown',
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
