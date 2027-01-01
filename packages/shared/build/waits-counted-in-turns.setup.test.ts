import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { createElement, useEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const LIMIT_MS = 100;
const LIMIT = { timeout: LIMIT_MS };
const HELD_BACK_MS = 15;
const HOPS = 10;

function holdBackTheOnlyThread(milliseconds: number): void {
  const until = performance.now() + milliseconds;
  while (performance.now() < until);
}

function ShownAfterManyHeldBackTasks({ onShown }: { readonly onShown?: () => void }) {
  const [hop, setHop] = useState(0);
  useEffect(() => {
    if (hop === HOPS) {
      onShown?.();
      return undefined;
    }
    const next = setTimeout(() => {
      holdBackTheOnlyThread(HELD_BACK_MS);
      setHop(hop + 1);
    });
    return () => clearTimeout(next);
  }, [hop, onShown]);
  return hop === HOPS ? 'shown' : 'not yet';
}

function AskingForEver() {
  const [answer, setAnswer] = useState('asking');
  useEffect(() => {
    void new Promise<string>(() => undefined).then(setAnswer);
  }, []);
  return answer;
}

function TickingForEver() {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const ticking = setInterval(() => setTicks((count) => count + 1));
    return () => clearInterval(ticking);
  }, []);
  return `tick ${ticks}`;
}

async function neverAnswer(): Promise<never> {
  return await new Promise(() => undefined);
}

async function rest(): Promise<void> {
  await new Promise((resolve) => {
    setTimeout(resolve, HELD_BACK_MS);
  });
}

describe('a wait counted in turns', () => {
  afterEach(() => {
    vi.useRealTimers();
    cleanup();
  });

  it('finds a text that a held back program shows after more milliseconds than the limit', async () => {
    const started = performance.now();
    render(createElement(ShownAfterManyHeldBackTasks));

    expect(await screen.findByText('shown', {}, LIMIT)).toBeTruthy();
    expect(performance.now() - started).toBeGreaterThan(LIMIT_MS);
  });

  it.each([
    ['of Testing Library', waitFor],
    ['of vitest', vi.waitFor],
  ])(
    'lets the `waitFor` %s pass its limit in milliseconds when the program is held back',
    async (_whose, wait) => {
      const onShown = vi.fn<() => void>();
      render(createElement(ShownAfterManyHeldBackTasks, { onShown }));

      await wait(() => expect(onShown).toHaveBeenCalledOnce(), LIMIT);
    },
  );

  it.each([
    ['`expect.poll`', () => expect.poll(() => true)],
    ['`vi.waitUntil`', () => vi.waitUntil(() => true)],
  ])('refuses %s, which reads the clock', (_name, wait) => {
    expect(wait).toThrow('Use vi.waitFor');
  });

  it.each([
    ['the text is wrong', AskingForEver, 'aksing'],
    ['the request never answers', AskingForEver, 'answered'],
    ['a timer repeats for ever', TickingForEver, 'done'],
  ])('says which text is missing when %s', async (_why, Screen, text) => {
    render(createElement(Screen));

    await expect(screen.findByText(text, {}, LIMIT)).rejects.toThrow(
      `Unable to find an element with the text: ${text}`,
    );
  });

  it('gives up on a check that never answers', async () => {
    await expect(waitFor(neverAnswer, LIMIT)).rejects.toThrow('Timed out in waitFor.');
    await expect(vi.waitFor(neverAnswer, LIMIT)).rejects.toThrow('Timed out in waitFor!');
  });

  it.each([
    { limit: 5, fewestLooks: 1, mostLooks: 5 },
    { limit: { timeout: 40, interval: 10 }, fewestLooks: 2, mostLooks: 40 },
  ])(
    'gives the last failure of the check, after the limit $limit the test chose',
    async ({ limit, fewestLooks, mostLooks }) => {
      let looks = 0;
      const onFailed = vi.fn<(error: unknown) => void>();
      const check = (): never => {
        looks += 1;
        throw new Error(`failure ${looks}`);
      };

      await vi.waitFor(check, limit).catch(onFailed);

      expect(onFailed).toHaveBeenCalledExactlyOnceWith(new Error(`failure ${looks}`));
      expect(looks).toBeGreaterThanOrEqual(fewestLooks);
      expect(looks).toBeLessThanOrEqual(mostLooks);
    },
  );

  it('leaves the other timers as they are, so one set by the check can be cleared', async () => {
    const onRung = vi.fn<() => void>();

    const check = vi.fn<() => void>().mockImplementationOnce(() => {
      clearTimeout(setTimeout(onRung, 1));
      throw new Error('not yet');
    });
    await waitFor(check);

    expect(onRung).not.toHaveBeenCalled();
  });

  it('leaves a wait on a fake clock to the test that moves it', async () => {
    vi.useFakeTimers();
    const onFailed = vi.fn<(error: unknown) => void>();
    void waitFor(neverAnswer, LIMIT).catch(onFailed);

    await vi.advanceTimersByTimeAsync(LIMIT_MS);

    expect(onFailed).toHaveBeenCalledOnce();
  });

  it.each([
    ['of Testing Library', waitFor],
    ['of vitest', vi.waitFor],
  ])('takes no turn more once the `waitFor` %s has its answer', async (_whose, wait) => {
    const takeTurn = vi.spyOn(vi, 'dynamicImportSettled');
    await wait(() => undefined);
    const turnsTaken = takeTurn.mock.calls.length;
    await rest();

    expect(takeTurn.mock.calls.length).toBe(turnsTaken);
    takeTurn.mockRestore();
  });

  it('moves the fake clock at each look, as vitest does', async () => {
    vi.useFakeTimers();
    const onRung = vi.fn<() => void>();
    setTimeout(onRung, LIMIT_MS);

    await vi.waitFor(() => expect(onRung).toHaveBeenCalledOnce());
  });

  it('counts no turn while a module is being loaded', async () => {
    const onLoaded = vi.fn<(word: string) => void>();
    void import('./waits-counted-in-turns-fixture/slowly-loaded').then(({ word }) => {
      onLoaded(word);
    });

    await waitFor(() => expect(onLoaded).toHaveBeenCalledWith('loaded'), LIMIT);
  });
});
