import type { BandCollectionName } from '@domain/read-group.core';
import { PRAGMA_REQUEST_HEADERS } from '@domain/request-headers.core';
import type { ApiRoot } from '@domain/stale-scope.core';
import type { Query, QueryClient } from '@tanstack/react-query';
import { ApiError } from '../api.client';
import { keepRefusalQuiet } from '../kept-refusal.store';
import { NetworkDropError } from '../read-batch.core';
import { selectWrittenRootsBehind } from '../queries/query-read-roots.core';
import { canAnswerEndedSession, isEndedSessionBody } from '../session-end.core';
import { type BandAlert, isOverdue, selectRefusalAlert } from './band-alert.core';
import type { BandCollections, OpenedCollections } from './band-collections.setup';
import { readBandListName } from './band-lists.core';
import { readFromNow } from './confirmed-changes.utils';
import {
  DELETE_METHOD,
  describeEarlierRow,
  HANDED_OVER,
  readHandedOver,
} from './earlier-change.core';
import { isExpired, judgeAnswer } from './change-verdict.core';
import { DeadlineError, LONGEST_ANSWER_WAIT_MS, withinDeadline } from './deadline.utils';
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

export type ChangeSeenAgain = Pick<ChangeToSend, 'mutations' | 'input'>;

export interface BandChangeRequest {
  readonly written: ApiRoot | ((input: unknown) => string | null);
  readonly send: (change: ChangeToSend) => Promise<ChangeAnswer>;
  readonly seeNow?: (change: ChangeSeenAgain, held: BandCollections) => unknown;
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
  readonly isRestored: boolean;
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
  readonly alert: (alert: BandAlert) => void;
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

interface AnsweredLists {
  readonly upToDate: ReadonlySet<BandCollectionName>;
  readonly inDoubt: ReadonlySet<BandCollectionName>;
}

interface Refusal {
  readonly status: number;
  readonly body: unknown;
  readonly isSetAside: boolean;
  readonly isNeverSent?: boolean;
}

const NO_LISTS: ReadonlySet<BandCollectionName> = new Set();

function isList({ queryKey }: Query): boolean {
  return readBandListName(queryKey) !== null;
}

// @FollowsBlueprint machine-singleton
export function createChangeRunner(settings: ChangeRunnerSettings): RunChange {
  const { queryClient, memberId, opened, requests, refusals } = settings;

  function readAgain(written: string | null, { upToDate, inDoubt }: AnsweredLists): void {
    const isBehind = ({ queryKey }: Query): boolean => {
      const name = readBandListName(queryKey);
      const isInDoubt = name !== null && inDoubt.has(name);
      const isUpToDate = name !== null && upToDate.has(name);
      const isWritten = written !== null && selectWrittenRootsBehind(queryKey[0]).includes(written);
      return isInDoubt || (!isUpToDate && isWritten);
    };
    void readFromNow(queryClient, { predicate: (query) => isList(query) && isBehind(query) });
    void queryClient.invalidateQueries({ predicate: (query) => !isList(query) && isBehind(query) });
  }

  function finish(attempt: ChangeAttempt, outcome: ChangeOutcome, lists: AnsweredLists): void {
    const tell = (): void => {
      attempt.settle(outcome);
      const written = requests[attempt.request]?.written ?? null;
      const root = typeof written === 'function' ? written(attempt.metadata.input) : written;
      readAgain(root, lists);
    };
    void attempt.whenDone.then(tell, tell);
  }

  async function refuse(
    attempt: ChangeAttempt,
    { status, body, isSetAside, isNeverSent = false }: Refusal,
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
    const { request, isRestored } = attempt;
    const alert = selectRefusalAlert({ request, status, isRestored, isNeverSent });
    if (alert !== null) settings.alert(alert);
    const error = new RefusedChangeError(refused, isSetAside);
    const inDoubt = new Set(metadata.things.map(({ collection }) => collection));
    finish(attempt, { kind: 'refused', error }, { upToDate: NO_LISTS, inDoubt });
  }

  async function accept(
    attempt: ChangeAttempt,
    changedRows: readonly KeptMutation[],
    { madeAt }: ChangeMetadata,
    answer: unknown,
  ): Promise<void> {
    const [subject] = changedRows;
    const replaced =
      subject === undefined
        ? []
        : selectReplacedRefusals(refusals.listOf(memberId), { memberId, madeAt, subject });
    for (const { key } of replaced) refusals.drop(key);
    const upToDate = new Set<BandCollectionName>();
    const behind = new Set<BandCollectionName>(requests[attempt.request]?.movesMoreRowsOf);
    const isHandedOver = attempt.request === HANDED_OVER;
    for (const mutation of isHandedOver ? [] : changedRows) {
      const rows = opened.rowsByName.get(mutation.collection);
      const answered = await rows?.confirm(mutation, answer, madeAt).catch(() => false);
      const isUpToDate = answered === true;
      if (isUpToDate) upToDate.add(mutation.collection);
      else behind.add(mutation.collection);
    }
    for (const name of behind) upToDate.delete(name);
    finish(attempt, { kind: 'accepted', answer }, { upToDate, inDoubt: NO_LISTS });
  }

  return async (attempt) => {
    const isOwnSession = settings.readMemberId() === memberId;
    if (!isOwnSession) throw new ChangeWaitsError(false);
    const metadata = readChangeMetadata(attempt.metadata);
    const isNewlyOverdue = !metadata.isOverdueReported && isOverdue(metadata.madeAt, Date.now());
    if (isNewlyOverdue) {
      settings.alert({ kind: 'overdue', request: attempt.request });
      Object.assign(attempt.metadata, { isOverdueReported: true });
    }
    const isTooOld = isExpired(metadata.madeAt, Date.now());
    if (isTooOld) {
      await refuse(attempt, {
        status: EXPIRED_STATUS,
        body: null,
        isSetAside: true,
        isNeverSent: true,
      });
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
