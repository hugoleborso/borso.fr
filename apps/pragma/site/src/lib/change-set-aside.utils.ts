export class ChangeSetAsideError extends Error {
  override readonly name = 'ChangeSetAsideError';
}

export interface SentChange {
  readonly error: unknown;
  readonly isError: boolean;
  readonly reset: () => void;
}

// @FollowsBlueprint utils-pure-module
export function selectChangeFailure(changes: readonly Pick<SentChange, 'error'>[]): unknown {
  const failed = changes.find(
    ({ error }) => error !== null && !(error instanceof ChangeSetAsideError),
  );
  return failed?.error ?? null;
}

export function hasChangeFailed(changes: readonly Pick<SentChange, 'error'>[]): boolean {
  return selectChangeFailure(changes) !== null;
}

export function unlessSetAside(tell: (error: unknown) => void): (error: unknown) => void {
  return (error) => {
    const isTold = error instanceof ChangeSetAsideError;
    if (!isTold) tell(error);
  };
}

export function forgetFailures(changes: readonly SentChange[]): void {
  for (const change of changes) {
    if (change.isError) change.reset();
  }
}
