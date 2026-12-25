import type { BandCollectionName } from '@domain/read-group.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import type { ApiRoot } from '@domain/stale-scope.core';
import type { QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { keepRefusalQuiet } from '../kept-refusal.store';
import { NetworkDropError } from '../read-batch.core';
import { selectWrittenRootsBehind } from '../queries/query-read-roots.core';
import { canAnswerEndedSession, isEndedSessionBody } from '../session-end.core';
import type { OpenedCollections } from './band-collections.setup';
import { readBandListName } from './band-lists.core';
import {
  DELETE_METHOD,
  describeEarlierRow,
  HANDED_OVER,
  readHandedOver,
} from './earlier-change.core';
import { isExpired, judgeAnswer } from './change-verdict.core';
import { DeadlineError, withinDeadline } from './deadline.utils';
import {
  type ChangeMetadata,
  describeMutations,
  type KeptMutation,
  type MutationToKeep,
  readChangeMetadata,
  type RefusedChange,
  selectReplacedRefusals,
} from './refused-changes.core';
import type { RefusedChanges } from './refused-changes.setup';

const LONGEST_ANSWER_WAIT_MS = 30_000;
const NOT_SENT_STATUS = 400;
const EXPIRED_STATUS = 408;

export interface ChangeToSend {
  readonly mutations: readonly KeptMutation[];
  readonly input: unknown;
  readonly options: { readonly headers: Record<string, string> };
}

export interface ChangeAnswer {
  readonly status: number;
  readonly json: () => Promise<unknown>;
}

export interface BandChangeRequest {
  readonly written: ApiRoot | ((input: unknown) => string | null);
  readonly send: (change: ChangeToSend) => Promise<ChangeAnswer>;
  readonly movesMoreRowsOf?: readonly BandCollectionName[];
}

export type BandChangeRequests = Readonly<Record<string, BandChangeRequest>>;

export class ChangeWaitsError extends Error {
  override readonly name = 'ChangeWaitsError';
  readonly isCut: boolean;
  readonly waitMilliseconds: number | null;
  constructor(isCut: boolean, waitMilliseconds: number | null = null) {
    super('the change waits');
    this.isCut = isCut;
    this.waitMilliseconds = waitMilliseconds;
  }
}

export class RefusedChangeError extends ApiError {
  readonly refusalKey: string;
  readonly isSetAside: boolean;
  constructor({ key, status, body }: RefusedChange, isSetAside: boolean) {
    super(status, `refused change ${String(status)}`, body);
    this.refusalKey = key;
    this.isSetAside = isSetAside;
  }
}

export interface ChangeAttempt {
  readonly request: string;
  readonly key: string;
  readonly mutations: readonly MutationToKeep[];
  readonly metadata: Record<string, unknown>;
  readonly whenDone: Promise<unknown>;
  readonly isHeard: boolean;
  readonly settle: (outcome: ChangeOutcome) => void;
}

export type ChangeOutcome =
  | { readonly kind: 'accepted'; readonly answer: unknown }
  | { readonly kind: 'refused'; readonly error: RefusedChangeError };

export interface ChangeRunnerSettings {
  readonly queryClient: QueryClient;
  readonly memberId: string;
  readonly readMemberId: () => string | null;
  readonly opened: Pick<OpenedCollections, 'rowsByName'>;
  readonly requests: BandChangeRequests;
  readonly refusals: RefusedChanges;
}

export type RunChange = (attempt: ChangeAttempt) => Promise<void>;

async function readBody(answer: ChangeAnswer): Promise<unknown> {
  const body: unknown = await answer.json().catch(() => null);
  return body;
}

function buildHeaders(key: string, { madeAt }: ChangeMetadata, tries: number) {
  return {
    [PRAGMA_REQUEST_HEADERS.idempotencyKey]: key,
    [PRAGMA_REQUEST_HEADERS.waitedMilliseconds]: String(Math.max(0, Date.now() - madeAt)),
    [PRAGMA_REQUEST_HEADERS.tries]: String(tries),
  };
}

function describeChangedRows(
  { request, mutations }: ChangeAttempt,
  { input, things }: ChangeMetadata,
): KeptMutation[] {
  const earlier = readHandedOver(request, input);
  if (earlier !== null) return describeEarlierRow(earlier, things);
  return describeMutations(mutations.filter(({ collection }) => collection.id !== HANDED_OVER));
}

async function sendOrWait(
  request: BandChangeRequest | undefined,
  change: ChangeToSend,
): Promise<ChangeAnswer> {
  if (request === undefined) return Response.json(null, { status: NOT_SENT_STATUS });
  try {
    return await withinDeadline(request.send(change), LONGEST_ANSWER_WAIT_MS);
  } catch (error) {
    const isCut = error instanceof NetworkDropError || error instanceof DeadlineError;
    if (isCut) throw new ChangeWaitsError(true);
    console.error('a change could not be sent', error);
    return Response.json(null, { status: NOT_SENT_STATUS });
  }
}

// @FollowsBlueprint machine-singleton
export function createChangeRunner(settings: ChangeRunnerSettings): RunChange {
  const { queryClient, memberId, opened, requests, refusals } = settings;

  function readAgain(written: string, upToDate: ReadonlySet<BandCollectionName>): void {
    void queryClient.invalidateQueries({
      predicate: ({ queryKey }) => {
        const name = readBandListName(queryKey);
        const isUpToDate = name !== null && upToDate.has(name);
        return !isUpToDate && selectWrittenRootsBehind(queryKey[0]).includes(written);
      },
    });
  }

  function finish(
    attempt: ChangeAttempt,
    outcome: ChangeOutcome,
    upToDate: ReadonlySet<BandCollectionName>,
  ): void {
    const tell = (): void => {
      attempt.settle(outcome);
      const written = requests[attempt.request]?.written ?? null;
      const root = typeof written === 'function' ? written(attempt.metadata.input) : written;
      if (root !== null) readAgain(root, upToDate);
    };
    void attempt.whenDone.then(tell, tell);
  }

  async function refuse(
    attempt: ChangeAttempt,
    { status, body, isSetAside }: { status: number; body: unknown; isSetAside: boolean },
  ): Promise<void> {
    const metadata = readChangeMetadata(attempt.metadata);
    const refused: RefusedChange = {
      key: attempt.key,
      memberId,
      request: attempt.request,
      metadata,
      mutations: describeChangedRows(attempt, metadata),
      status,
      body,
      refusedAt: Date.now(),
    };
    if (attempt.isHeard) keepRefusalQuiet(attempt.key);
    await refusals.add(refused);
    const error = new RefusedChangeError(refused, isSetAside);
    finish(attempt, { kind: 'refused', error }, new Set());
  }

  async function accept(
    attempt: ChangeAttempt,
    changedRows: readonly KeptMutation[],
    { madeAt }: ChangeMetadata,
    answer: unknown,
  ): Promise<void> {
    const upToDate = new Set<BandCollectionName>();
    const isHandedOver = attempt.request === HANDED_OVER;
    for (const mutation of isHandedOver ? [] : changedRows) {
      const rows = opened.rowsByName.get(mutation.collection);
      const isConfirmed = await rows?.confirm(mutation, answer).then(
        () => true,
        () => false,
      );
      const isUpToDate = isConfirmed === true;
      if (isUpToDate) upToDate.add(mutation.collection);
      else upToDate.delete(mutation.collection);
    }
    for (const name of requests[attempt.request]?.movesMoreRowsOf ?? []) upToDate.delete(name);
    const [subject] = changedRows;
    const replaced =
      subject === undefined
        ? []
        : selectReplacedRefusals(refusals.listOf(memberId), { memberId, madeAt, subject });
    for (const { key } of replaced) refusals.drop(key);
    finish(attempt, { kind: 'accepted', answer }, upToDate);
  }

  return async (attempt) => {
    const isOwnSession = settings.readMemberId() === memberId;
    if (!isOwnSession) throw new ChangeWaitsError(false);
    const metadata = readChangeMetadata(attempt.metadata);
    const isTooOld = isExpired(metadata.madeAt, Date.now());
    if (isTooOld) {
      await refuse(attempt, { status: EXPIRED_STATUS, body: null, isSetAside: true });
      return;
    }
    const earlier = readHandedOver(attempt.request, metadata.input);
    const mutations = describeChangedRows(attempt, metadata);
    const tries = metadata.tries + 1;
    Object.assign(attempt.metadata, { tries });
    const response = await sendOrWait(requests[attempt.request], {
      mutations,
      input: metadata.input,
      options: { headers: buildHeaders(attempt.key, metadata, tries) },
    });
    const { status } = response;
    const body = await readBody(response);
    const isSessionEnded = canAnswerEndedSession(status) && isEndedSessionBody(body);
    if (isSessionEnded) throw new ChangeWaitsError(false);
    const isMaybeSentBefore = metadata.tries > 0 || earlier !== null;
    const isDeletion = mutations[0]?.type === 'delete' || earlier?.method === DELETE_METHOD;
    const isDeletionSentAgain = isMaybeSentBefore && isDeletion;
    const verdict = judgeAnswer({
      status,
      serverErrors: metadata.serverErrors,
      isDeletionSentAgain,
    });
    const isWaiting = verdict.kind === 'try-again';
    if (isWaiting) {
      Object.assign(attempt.metadata, { serverErrors: verdict.serverErrors });
      throw new ChangeWaitsError(false, verdict.waitMilliseconds);
    }
    const isAccepted = verdict.kind === 'accepted';
    if (isAccepted) {
      await accept(attempt, mutations, metadata, body);
      return;
    }
    await refuse(attempt, { status, body, isSetAside: verdict.kind === 'set-aside' });
  };
}
