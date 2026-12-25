import type { ParseKeys } from 'i18next';
import { KeptRefusalError } from './api.client';
import { RefusedChangeError } from './band/change-runner.setup';
import { BandStoppedError } from './band/change-waiter.utils';
import { ChangeSetAsideError } from './change-set-aside.utils';
import { isRecordGone } from './missing-record.utils';
import { selectUnkeptFailureKey } from './needs-network.utils';
import { readIdentifiers } from './outbox-rows.core';
import { PasskeyPromptClosedError } from './passkey-prompt.utils';

export type FailedReadKey = Extract<ParseKeys, 'common.readFailed' | 'common.readGone'>;
export type FailedChangeKey = Extract<ParseKeys, 'common.writeFailed' | 'common.needsNetwork'>;

export interface ReadProgress {
  readonly status: 'pending' | 'error' | 'success';
  readonly fetchStatus: 'fetching' | 'paused' | 'idle';
  readonly errorUpdateCount: number;
}

export interface ShownRead extends ReadProgress {
  readonly isShown: boolean;
}

export interface SentChange {
  readonly mutationId: number;
  readonly scopeId: string | undefined;
  readonly variables: unknown;
}

export interface ChangeOutcome {
  readonly status: 'idle' | 'pending' | 'error' | 'success';
  readonly error: unknown;
}

export interface FailedChange {
  readonly mutationId: number;
  readonly identity: string;
  readonly error: unknown;
}

export function isReadUnanswered(read: ReadProgress): boolean {
  if (read.status !== 'pending') return read.status === 'error';
  return read.errorUpdateCount > 0 || read.fetchStatus === 'paused';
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

export interface SaidFailures {
  has(error: unknown): boolean;
}

export function listUnsaid(errors: unknown, said: SaidFailures): object[] {
  return [errors]
    .flat()
    .flatMap((error) =>
      typeof error === 'object' && error !== null && !said.has(error) ? [error] : [],
    );
}

export function readKeptRefusals(errors: readonly object[]): string[] {
  return errors.flatMap((error) =>
    error instanceof KeptRefusalError || error instanceof RefusedChangeError
      ? error.refusalKey
      : [],
  );
}

export interface WatchedRead {
  readonly observers: readonly {
    readonly options: { readonly meta?: { isReadAhead?: boolean } };
  }[];
  readonly isActive: () => boolean;
}

export function isShownOnScreen(read: WatchedRead): boolean {
  const isReadByScreen = read.observers.some(({ options }) => options.meta?.isReadAhead !== true);
  return isReadByScreen && read.isActive();
}

export function isUntoldOnScreen(
  read: WatchedRead & { readonly queryKey: readonly unknown[] },
  refused: readonly { readonly createdId?: string | undefined }[],
): boolean {
  const isOfRefusedRow = refused.some(
    ({ createdId }) => createdId !== undefined && read.queryKey.includes(createdId),
  );
  return !isOfRefusedRow && isShownOnScreen(read);
}

export function listReadFailures(
  read: ShownRead,
  error: unknown,
  said: SaidFailures,
): readonly unknown[] {
  const isTold = !read.isShown || !isReadUnanswered(read) || said.has(error);
  return isTold ? [] : [error];
}

// @FollowsBlueprint core-decision
export function selectFailedReadKey(errors: readonly unknown[]): FailedReadKey | null {
  if (errors.length === 0) return null;
  return errors.every(isRecordGone) ? 'common.readGone' : 'common.readFailed';
}

export function selectUntoldChange(
  failed: readonly FailedChange[],
  said: SaidFailures,
): FailedChangeKey | null {
  const untold = failed.findLast(({ error }) => !said.has(error));
  if (untold === undefined) return null;
  return selectUnkeptFailureKey(untold.error, 'common.writeFailed');
}

const ERRORS_TOLD_ELSEWHERE = [
  ChangeSetAsideError,
  KeptRefusalError,
  RefusedChangeError,
  BandStoppedError,
  PasskeyPromptClosedError,
] as const;

function isLeftToTheNotice(error: unknown): boolean {
  return !ERRORS_TOLD_ELSEWHERE.some((told) => error instanceof told);
}

function rememberFailure(
  failed: readonly FailedChange[],
  change: SentChange,
  error: unknown,
): readonly FailedChange[] {
  if (!isLeftToTheNotice(error)) return failed;
  return [...failed, { mutationId: change.mutationId, identity: identifyChange(change), error }];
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
  if (outcome.status === 'error') return rememberFailure(failed, change, outcome.error);
  return failed;
}
