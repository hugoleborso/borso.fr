import type { ChangeOutcome } from './change-runner.setup';

export interface BandChange {
  readonly kept: Promise<void>;
  readonly answered: Promise<unknown>;
}

export interface Waiter {
  readonly keep: () => void;
  readonly settle: (outcome: ChangeOutcome) => void;
  readonly fail: (error: unknown) => void;
}

interface Deferred {
  readonly promise: Promise<unknown>;
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: unknown) => void;
}

function createDeferred(): Deferred {
  const settlers: Pick<Deferred, 'resolve' | 'reject'>[] = [];
  const promise = new Promise<unknown>((resolve, reject) => {
    settlers.push({ resolve, reject });
  });
  return {
    promise,
    resolve: (value) => settlers.forEach((settler) => settler.resolve(value)),
    reject: (error) => settlers.forEach((settler) => settler.reject(error)),
  };
}

// @FollowsBlueprint utils-pure-module
export function createWaiter(onSettled: () => void): BandChange & { readonly waiter: Waiter } {
  const keeping = createDeferred();
  const answering = createDeferred();
  const keep = (): void => keeping.resolve(null);
  const answered = answering.promise.finally(() => {
    keep();
    onSettled();
  });
  void answered.catch(() => undefined);
  return {
    kept: keeping.promise.then(() => undefined),
    answered,
    waiter: {
      keep,
      settle: (outcome) => {
        if (outcome.kind === 'accepted') answering.resolve(outcome.answer);
        else answering.reject(outcome.error);
      },
      fail: answering.reject,
    },
  };
}
