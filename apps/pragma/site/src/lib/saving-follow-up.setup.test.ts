// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { followAnswer, followSaving, lockFormDuring, whenSaved } from './saving-follow-up.setup';

const LONGER_THAN_THE_WAIT_MS = 3_000;

// @FollowsBlueprint test-pure-unit
describe('what follows a save the server has not answered', () => {
  let movedTo: string[] = [];
  const move = (): void => {
    movedTo.push('next screen');
  };

  beforeEach(() => {
    vi.useFakeTimers();
    movedTo = [];
    history.replaceState(null, '', '/setlists');
  });

  afterEach(() => {
    vi.useRealTimers();
    history.replaceState(null, '', '/');
  });

  it('moves on when the member stayed', async () => {
    followSaving(Promise.resolve(), { onSaved: move, onError: move });
    void whenSaved(Promise.resolve(), move);
    await vi.advanceTimersByTimeAsync(0);
    expect(movedTo).toHaveLength(2);
  });

  it('moves nothing when the member left meanwhile, and still tidies up', async () => {
    const tidied = vi.fn();
    const saving = new Promise<void>((resolve) => {
      setTimeout(resolve, LONGER_THAN_THE_WAIT_MS);
    });
    followSaving(saving, { onSaved: move, onSavedAnywhere: tidied, onError: move });
    const ended = vi.fn();
    void whenSaved(saving, move).then(ended);
    history.replaceState(null, '', '/tasks');
    await vi.advanceTimersByTimeAsync(2 * LONGER_THAN_THE_WAIT_MS);
    expect(tidied).toHaveBeenCalledOnce();
    expect(ended).toHaveBeenCalledOnce();
    expect(movedTo).toEqual([]);
  });

  it('locks the form while its row is created, until the answer, a refusal or the keeping', async () => {
    document.body.innerHTML = '<main></main>';
    const isLocked = (): boolean => document.querySelector('[inert]') !== null;
    const created = Promise.resolve('row');
    expect(lockFormDuring(created)).toBe(created);
    expect(isLocked()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(isLocked()).toBe(false);
    lockFormDuring(Promise.reject(new Error('refused'))).catch(() => undefined);
    expect(isLocked()).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(isLocked()).toBe(false);
    document.body.replaceChildren();
  });

  it('tells a refusal wherever the member is', async () => {
    const onError = vi.fn();
    followSaving(Promise.reject(new Error('refused')), { onSaved: move, onError });
    history.replaceState(null, '', '/tasks');
    await vi.advanceTimersByTimeAsync(0);
    expect(onError).toHaveBeenCalledOnce();
  });

  it('never says kept for a save the server answered at once', async () => {
    const steps: string[] = [];
    const follow = (saving: Promise<unknown>): void =>
      followAnswer(saving, {
        onKept: () => steps.push('kept'),
        onAnswered: () => steps.push('answered'),
        onRefused: () => steps.push('refused'),
      });
    follow(Promise.resolve());
    follow(Promise.reject(new Error('refused')));
    await vi.advanceTimersByTimeAsync(2 * LONGER_THAN_THE_WAIT_MS);
    expect(steps).toEqual(['answered', 'refused']);
  });
});
