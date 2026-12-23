import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { buildFailureFields, describeThrownValue, listKnownTexts } from './thrown-value.core';

const FRAME = '    at readRow (/var/task/index.mjs:12:3)';

function buildNamedFailure(): Error {
  const failure = new TypeError('cannot read the row');
  failure.stack = `TypeError: cannot read the row\n${FRAME}`;
  return failure;
}

const REPOSITORY_FRAMES = [
  '    at PreparedQuery.execute (file:///var/task/node_modules/.pnpm/orm@1.0.0/session.js:41:15)',
  '    at async Object.<anonymous> (/var/task/index.mjs:9:21)',
  '    at async /var/task/index.mjs:7:1',
  '    at node:internal/main:5:2',
].join('\n');

function buildQuotingFailure(message: string): Error {
  const failure = new Error(message);
  failure.stack = `Error: ${message}\n${REPOSITORY_FRAMES}`;
  return failure;
}

// @FollowsBlueprint test-pure-unit
describe('describeThrownValue', () => {
  it('names an error after its class and keeps its stack frames, never its message', () => {
    expect(describeThrownValue(buildNamedFailure())).toEqual({
      type: 'TypeError',
      code: undefined,
      stack: FRAME,
    });
  });

  it('describes a failed query by the code of its driver and its frames, with no parameter', () => {
    const refusal = Object.assign(new Error('refused "secret"'), { code: '23505' });
    const described = describeThrownValue(new DrizzleQueryError('select $1', ['secret'], refusal));

    expect(described.code).toBe('23505');
    expect(described.failedQuery).toBe('Error code=23505, in: select $1');
    expect(described.stack).toMatch(/^ {4}at /);
    expect(JSON.stringify(described)).not.toContain('secret');
  });

  it('describes a thrown value that is not an error by that fact alone, never its text', () => {
    expect(describeThrownValue('ada@example.test')).toEqual({
      type: 'NonErrorThrown',
      code: undefined,
      stack: undefined,
    });
  });
});

describe('describeThrownValue, for a message that quotes a value', () => {
  it.each([
    ['a statement parameter', 'Failed query: select 1\nparams: ada@example.test,first\nsecond'],
    ['a value of the database', 'invalid input syntax for type integer: "ada@example.test"'],
    ['a line shaped like a frame', 'params: hi\n    at 12 rue des Lilas, ada@example.test'],
    ['a whole frame', 'params: hi\n    at ada (/home/ada:1:1)\n    at /home/ada:1:1'],
  ])('keeps the frames of the code and nothing of %s', (_label, message) => {
    expect(describeThrownValue(buildQuotingFailure(message))).toEqual({
      type: 'Error',
      code: undefined,
      stack: REPOSITORY_FRAMES,
    });
  });

  it('keeps only whole frames of a stack that no longer holds the message', () => {
    const failure = buildQuotingFailure('first\n    at 12 rue des Lilas, ada@example.test');
    failure.message = 'renamed';
    failure.stack = `${failure.stack ?? ''}\n    at Ada (/home/ada:1:1) lives here\nhi    at /a:1:1`;

    expect(describeThrownValue(failure).stack).toBe(REPOSITORY_FRAMES);
  });

  it('leaves the stack out when it holds no frame', () => {
    const failure = new Error('cannot read');
    failure.stack = 'Error: cannot read';
    expect(describeThrownValue(failure).stack).toBeUndefined();
  });

  it('keeps an error with no stack without one', () => {
    const failure = new Error('cannot read');
    delete failure.stack;
    expect(describeThrownValue(failure).stack).toBeUndefined();
  });

  it('names the code of the error, or else of its cause', () => {
    const cause = Object.assign(new Error('duplicate key'), { code: '23505' });
    expect(describeThrownValue(cause).code).toBe('23505');
    expect(buildFailureFields(new Error('Failed query', { cause }))).toHaveProperty(
      ['error.code'],
      '23505',
    );
    expect(describeThrownValue(Object.assign(new Error('odd'), { code: 12 })).code).toBeUndefined();
    expect(describeThrownValue(new Error('odd', { cause: null })).code).toBeUndefined();
  });
});

describe('buildFailureFields', () => {
  it('marks the event failed and carries the error type and stack', () => {
    expect(buildFailureFields(buildNamedFailure())).toEqual({
      outcome: 'failed',
      'error.type': 'TypeError',
      'error.stack': FRAME,
    });
  });

  it('carries the statement of a failed query, and none of its values', () => {
    const refusal = Object.assign(new Error('refused "secret"'), { code: '23505' });
    expect(
      buildFailureFields(new DrizzleQueryError('select $1', ['secret'], refusal)),
    ).toStrictEqual({
      outcome: 'failed',
      'error.type': 'Error',
      'error.code': '23505',
      'error.failed_query': 'Error code=23505, in: select $1',
      'error.stack': expect.stringMatching(/^ {4}at /),
    });
  });

  it('leaves the stack out when the thrown value has none', () => {
    expect(buildFailureFields(42)).toStrictEqual({
      outcome: 'failed',
      'error.type': 'NonErrorThrown',
    });
  });
});

describe('listKnownTexts', () => {
  it('lists a text that is known, and nothing for one that is not', () => {
    expect(listKnownTexts('23505')).toStrictEqual(['23505']);
    expect(listKnownTexts(undefined)).toStrictEqual([]);
  });
});
