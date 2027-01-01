import { expect, vi } from 'vitest';

const DEFAULT_TURNS_BEFORE_GIVING_UP = 1_000;
const DEFAULT_MS_BETWEEN_LOOKS = 50;
const NAME_OF_THE_LIMIT_OF_TESTING_LIBRARY = 'handleTimeout';
const GIVEN_UP = Symbol('given up');
const setRealTimeout = globalThis.setTimeout;

interface Wait {
  isOver: boolean;
}

async function takeOneTurnOfAtLeastOneMillisecondOnceModulesAreLoaded(): Promise<void> {
  await vi.dynamicImportSettled();
}

async function takeTurns(turns: number, wait: Wait): Promise<typeof GIVEN_UP> {
  for (let turn = 0; turn < turns && !wait.isOver; turn += 1) {
    await takeOneTurnOfAtLeastOneMillisecondOnceModulesAreLoaded();
  }
  return GIVEN_UP;
}

async function giveUpAfterTurns(turns: number, wait: Wait, giveUp: () => void): Promise<void> {
  await takeTurns(turns, wait);
  if (!wait.isOver) giveUp();
}

async function startWaitOfTestingLibrary<Result>(start: () => Promise<Result>): Promise<Result> {
  const { setTimeout } = globalThis;
  const isClockMovedByTheTest = Object.hasOwn(setTimeout, 'clock');
  if (isClockMovedByTheTest) return await start();
  const wait: Wait = { isOver: false };
  const setTimer = (run: () => void, delay = DEFAULT_TURNS_BEFORE_GIVING_UP, ...values: []) => {
    if (run.name !== NAME_OF_THE_LIMIT_OF_TESTING_LIBRARY) return setTimeout(run, delay, ...values);
    void giveUpAfterTurns(delay, wait, run);
    return undefined;
  };
  Reflect.set(globalThis, 'setTimeout', setTimer);
  let waiting: Promise<Result>;
  try {
    waiting = start();
  } finally {
    globalThis.setTimeout = setTimeout;
  }
  try {
    return await waiting;
  } finally {
    wait.isOver = true;
  }
}

async function sleep(milliseconds: number): Promise<void> {
  await new Promise((resolve) => {
    setRealTimeout(resolve, milliseconds);
  });
}

function moveFakeClock(milliseconds: number): void {
  if (!vi.isFakeTimers()) return;
  vi.advanceTimersByTime(milliseconds);
}

vi.waitFor = async (check, options = {}) => {
  const { timeout: turns = DEFAULT_TURNS_BEFORE_GIVING_UP, interval = DEFAULT_MS_BETWEEN_LOOKS } =
    typeof options === 'number' ? { timeout: options } : options;
  const wait: Wait = { isOver: false };
  const limit = takeTurns(turns, wait);
  let failure: unknown = new Error('Timed out in waitFor!');
  try {
    for (
      let rest: unknown;
      rest !== GIVEN_UP;
      rest = await Promise.race([sleep(interval), limit])
    ) {
      moveFakeClock(interval);
      try {
        const seen = await Promise.race([check(), limit]);
        if (seen !== GIVEN_UP) return seen;
      } catch (error) {
        failure = error;
      }
    }
  } finally {
    wait.isOver = true;
  }
  throw failure;
};

function refuseWaitByTheClock(): never {
  throw new Error('This wait gives up by the clock. Use vi.waitFor, which counts turns.');
}

expect.poll = refuseWaitByTheClock;
vi.waitUntil = refuseWaitByTheClock;

if (typeof document !== 'undefined') {
  const { configure, getConfig } = await import('@testing-library/react');
  const config = getConfig();
  configure({
    asyncWrapper: async (start: () => Promise<unknown>) => {
      const seen: unknown = await config.asyncWrapper(() => startWaitOfTestingLibrary(start));
      return seen;
    },
  });
}
