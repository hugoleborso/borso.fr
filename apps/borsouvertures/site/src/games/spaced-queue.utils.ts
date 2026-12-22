export interface SpacedQueueOptions {
  gapMilliseconds: number;
  readNow: () => Date;
  wait: (milliseconds: number, signal: AbortSignal) => Promise<void>;
}

export interface SpacedQueue {
  run: <Answer>(job: () => Promise<Answer>, signal: AbortSignal) => Promise<Answer>;
}

// @FollowsBlueprint utils-pure-module
export function createSpacedQueue(options: SpacedQueueOptions): SpacedQueue {
  const queue: { tail: Promise<unknown>; freeAt: number } = { tail: Promise.resolve(), freeAt: 0 };

  async function runSpaced<Answer>(
    job: () => Promise<Answer>,
    signal: AbortSignal,
  ): Promise<Answer> {
    const waitMilliseconds = queue.freeAt - options.readNow().getTime();
    if (waitMilliseconds > 0) await options.wait(waitMilliseconds, signal);
    try {
      return await job();
    } finally {
      queue.freeAt = options.readNow().getTime() + options.gapMilliseconds;
    }
  }

  return {
    run: (job, signal) => {
      const queued = queue.tail.then(() => runSpaced(job, signal));
      queue.tail = queued.catch(() => undefined);
      return queued;
    },
  };
}
