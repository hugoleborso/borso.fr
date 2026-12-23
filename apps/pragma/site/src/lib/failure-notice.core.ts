import type { ParseKeys } from 'i18next';
import { ChangeSetAsideError } from './change-set-aside.utils';
import { selectUnkeptFailureKey } from './needs-network.utils';
import { readIdentifiers } from './outbox-rows.core';

export type SaidByScreen = (error: unknown) => boolean;

export const SAID_BY_SCREEN: { readonly isSaidByScreen: SaidByScreen } = {
  isSaidByScreen: () => true,
};

export type FailedChangeKey = Extract<ParseKeys, 'common.writeFailed' | 'common.needsNetwork'>;

export interface ReadProgress {
  readonly status: 'pending' | 'error' | 'success';
  readonly fetchStatus: 'fetching' | 'paused' | 'idle';
  readonly errorUpdateCount: number;
}

export interface SentChange {
  readonly mutationId: number;
  readonly scopeId: string | undefined;
  readonly variables: unknown;
}

export interface ChangeOutcome {
  readonly status: 'idle' | 'pending' | 'error' | 'success';
  readonly error: unknown;
  readonly isScreenThere: boolean;
  readonly isSaidByScreen: SaidByScreen | undefined;
}

export interface ShownRead extends ReadProgress {
  readonly isShown: boolean;
  readonly error: unknown;
  readonly marks: readonly (SaidByScreen | undefined)[];
}

export interface FailedChange {
  readonly mutationId: number;
  readonly identity: string;
  readonly messageKey: FailedChangeKey;
}

export function isReadUnanswered(read: ReadProgress): boolean {
  if (read.status !== 'pending') return read.status === 'error';
  return read.errorUpdateCount > 0 || read.fetchStatus === 'paused';
}

export function isReadFailureToTell(read: ShownRead): boolean {
  if (!read.isShown || !isReadUnanswered(read)) return false;
  return !read.marks.some((isSaidByScreen) => isSaidByScreen?.(read.error) === true);
}

export function identifyChange({ scopeId, variables }: SentChange): string {
  const fields = Object.entries(variables ?? {}).toSorted(([left], [right]) =>
    left.localeCompare(right),
  );
  const ownId = fields.find(([name]) => name === 'id');
  const naming = ownId === undefined ? fields : [ownId];
  return JSON.stringify([
    scopeId,
    fields.map(([name]) => name),
    naming.flatMap(([, value]) => (typeof value === 'string' ? readIdentifiers(value) : [])),
  ]);
}

function rememberFailure(
  failed: readonly FailedChange[],
  change: SentChange,
  { error, isScreenThere, isSaidByScreen }: ChangeOutcome,
): readonly FailedChange[] {
  if (error instanceof ChangeSetAsideError) return failed;
  if (isScreenThere && isSaidByScreen?.(error) === true) return failed;
  const messageKey = selectUnkeptFailureKey(error, 'common.writeFailed');
  return [
    ...failed,
    { mutationId: change.mutationId, identity: identifyChange(change), messageKey },
  ];
}

function forgetWhatWentThrough(
  failed: readonly FailedChange[],
  change: SentChange,
): readonly FailedChange[] {
  const identity = identifyChange(change);
  return failed.filter(
    (failure) => failure.identity !== identity || failure.mutationId > change.mutationId,
  );
}

// @FollowsBlueprint core-decision
export function recordOutcome(
  failed: readonly FailedChange[],
  change: SentChange,
  outcome: ChangeOutcome,
): readonly FailedChange[] {
  if (outcome.status === 'success') return forgetWhatWentThrough(failed, change);
  if (outcome.status === 'error') return rememberFailure(failed, change, outcome);
  return failed;
}
