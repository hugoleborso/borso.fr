import type { ChangeOutcome } from './change-runner.setup';

export class BandStoppedError extends Error {
  override readonly name = 'BandStoppedError';
}

export interface BandChange {
  readonly kept: Promise<boolean>;
  readonly answered: Promise<unknown>;
}

export interface Waiter {
  readonly keep: (isOnDisk: boolean) => void;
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
export function createWaiter(
  onSettled: () => void,
  onStored: () => void,
): BandChange & { readonly waiter: Waiter } {
  const keeping = createDeferred();
  const answering = createDeferred();
  const keep = (isOnDisk: boolean): void => keeping.resolve(isOnDisk);
  const settleAs = (isAccepted: boolean): void => {
    keep(isAccepted);
    onSettled();
  };
  answering.promise.then(
    () => settleAs(true),
    () => settleAs(false),
  );
  const answered = answering.promise;
  void answered.catch(() => undefined);
  return {
    kept: keeping.promise.then((isOnDisk) => isOnDisk === true),
    answered,
    waiter: {
      keep: (isOnDisk) => {
        keep(isOnDisk);
        onStored();
      },
      settle: (outcome) => {
        if (outcome.kind === 'accepted') answering.resolve(outcome.answer);
        else answering.reject(outcome.error);
      },
      fail: answering.reject,
    },
  };
}
