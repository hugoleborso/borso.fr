import { expect, it } from 'vitest';
import { type OutboxAttempt, readAnswer, sendWithinDeadline } from './outbox-attempt.utils';
import { buildKeptChange } from './outbox.test-utils';

const never = <Result>(): Promise<Result> => new Promise(() => undefined);

// @FollowsBlueprint test-pure-unit
it('gives the answer of the server when it comes first', async () => {
  const answered: OutboxAttempt = { kind: 'answered', response: new Response() };
  const attempt = await sendWithinDeadline(
    { send: () => Promise.resolve(answered), wait: () => never() },
    buildKeptChange(),
  );
  expect(attempt).toBe(answered);
});

it('counts a request that hangs for thirty seconds as cut', async () => {
  const waits: number[] = [];
  const attempt = await sendWithinDeadline(
    {
      send: () => never(),
      wait: (milliseconds) => {
        waits.push(milliseconds);
        return Promise.resolve();
      },
    },
    buildKeptChange(),
  );
  expect(attempt).toEqual({ kind: 'dropped', error: new Error('no-answer') });
  expect(waits).toEqual([30_000]);
});

it('reads the answer of the server without using it up, and null when it is no JSON', async () => {
  const response = Response.json({ error: 'gone' });
  expect(await readAnswer(response)).toEqual({ error: 'gone' });
  expect(await response.json()).toEqual({ error: 'gone' });
  expect(await readAnswer(new Response('<html>'))).toBeNull();
});
