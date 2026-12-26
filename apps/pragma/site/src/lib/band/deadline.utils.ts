export const LONGEST_ANSWER_WAIT_MS = 30_000;

export class DeadlineError extends Error {
  override readonly name = 'DeadlineError';
}

// @FollowsBlueprint utils-pure-module
export function withinDeadline<Result>(
  operation: Promise<Result>,
  milliseconds: number,
): Promise<Result> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new DeadlineError(`no answer after ${String(milliseconds)} ms`)),
      milliseconds,
    );
    void operation.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}
