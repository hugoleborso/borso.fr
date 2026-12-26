import { describe, expect, it, vi } from 'vitest';
import { RefusedChangeError } from './change-runner.setup';
import { BandStoppedError, createWaiter } from './change-waiter.utils';

const REFUSED = {
  key: 'key-1',
  memberId: 'anna',
  request: 'renameSong',
  metadata: {
    memberId: 'anna',
    madeAt: 0,
    serverErrors: 0,
    tries: 1,
    isOverdueReported: false,
    things: [],
  },
  mutations: [],
  status: 409,
  body: { error: 'taken' },
  refusedAt: 1,
};

// @FollowsBlueprint test-pure-unit
describe('BandStoppedError', () => {
  it('says what it is wherever an error is written out', () => {
    expect(String(new BandStoppedError('too late'))).toBe('BandStoppedError: too late');
  });
});

// @FollowsBlueprint test-pure-unit
describe('createWaiter', () => {
  it('says the change is kept before the server answered', async () => {
    const onSettled = vi.fn();
    const { kept, waiter } = createWaiter(onSettled, () => undefined);
    waiter.keep(true);
    await expect(kept).resolves.toBe(true);
    expect(onSettled).not.toHaveBeenCalled();
  });

  it('gives the answer of an accepted change', async () => {
    const onSettled = vi.fn();
    const { kept, answered, waiter } = createWaiter(onSettled, () => undefined);
    waiter.settle({ kind: 'accepted', answer: { id: 'song-1' } });
    await expect(answered).resolves.toEqual({ id: 'song-1' });
    await expect(kept).resolves.toBe(true);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it('fails with the refusal, which names the change set aside', async () => {
    const { answered, waiter } = createWaiter(
      () => undefined,
      () => undefined,
    );
    waiter.settle({ kind: 'refused', error: new RefusedChangeError(REFUSED, false) });
    await expect(answered).rejects.toMatchObject({
      status: 409,
      body: { error: 'taken' },
      refusalKey: 'key-1',
      isSetAside: false,
    });
  });

  it('ends the wait of a change that never got an answer', async () => {
    const { answered, kept, waiter } = createWaiter(
      () => undefined,
      () => undefined,
    );
    waiter.fail(new Error('the band stopped'));
    await expect(answered).rejects.toThrow('the band stopped');
    await expect(kept).resolves.toBe(false);
  });
});
