import { allocateSeats, countSeatsLeft, type SeatAllocation } from '@domain/seat-allocation.core';
import { collectAccountsById } from '../auth/auth.service';
import {
  EditionNotFoundError,
  type EditionSettings,
  getEditionSettings,
  getEditionSettingsOfExistingEdition,
  selectSeatCounts,
  selectSeatsToGive,
} from '../edition/edition-settings.service';
import { hasEdition, type KeptEdition, runInKeptEdition } from '../edition/edition.service';
import {
  projectPublicRegistrationSettings,
  type PublicRegistrationSettings,
} from '../edition/edition-settings.core';
import { addWideEventFields } from '@borso/shared/observability/wide-event';
import type { DatabaseExecutor } from '../database/client';
import { hasRunnerAPassage } from '../passage/passage.service';
import { hasRunnerAManualDidNotFinish, hasRunnerAnActivePunch } from '../punch/punch.service';
import {
  findRunnerLockedWithin,
  listRunners,
  removeConfirmedRunner,
  NoBibLeftError,
} from '../runner/runner.service';
import {
  projectTeamView,
  type RegistrationRefusalStatus,
  selectHttpStatusForRefusal,
  type TeamRoster,
} from './registration.core';
import {
  findShotgunRequest,
  findShotgunRequestForUpdate,
  listEditionRequests,
  listEditionWaiverAcceptances,
  listMembersOfTeams,
  recordRefund,
  runInOneTransaction,
  updateShotgunRequest,
} from './registration.repository';
import { isRequestClaimed } from './shotgun-claim.core';
import type {
  ClaimedShotgunRequest,
  RegistrationRefusal,
  ShotgunRequestChange,
  ShotgunRequestRecord,
  Team,
  TeamView,
  WaiverAcceptance,
} from './registration.types';

// @FollowsBlueprint named-domain-error
export class RegistrationRefusedError extends Error {
  override readonly name = 'RegistrationRefusedError';
  constructor(
    public readonly reason: RegistrationRefusal,
    public readonly opensAt: Date | null = null,
  ) {
    super(`registration refused: ${reason}`);
  }
}

export function refuseRegistration(reason: RegistrationRefusal, opensAt: Date | null = null) {
  addWideEventFields({ 'registration.refusal': reason });
  return new RegistrationRefusedError(reason, opensAt);
}

export function readRefusalReason(error: unknown): RegistrationRefusal | null {
  if (error instanceof RegistrationRefusedError) return error.reason;
  return null;
}

export interface EditionAllocation {
  readonly requests: readonly ShotgunRequestRecord[];
  readonly allocationById: ReadonlyMap<string, SeatAllocation>;
}

export async function readEditionAllocation(
  settings: EditionSettings,
  now: Date,
  executor?: DatabaseExecutor,
): Promise<EditionAllocation> {
  const requests = await listEditionRequests(settings.editionSlug, executor);
  const isEditionKept = await hasEdition(settings.editionSlug, executor);
  const seats = selectSeatsToGive(settings, isEditionKept);
  const allocations = allocateSeats(requests, seats, now);
  addWideEventFields({
    'edition.slug': settings.editionSlug,
    'registration.edition_requests': requests.length,
  });
  return {
    requests,
    allocationById: new Map(allocations.map((allocation) => [allocation.requestId, allocation])),
  };
}

// @FollowsBlueprint service-read-model
export async function getPublicRegistrationSettings(
  editionSlug: string,
  now: Date,
): Promise<PublicRegistrationSettings> {
  const settings = await getEditionSettingsOfExistingEdition(editionSlug);
  const allocation = await readEditionAllocation(settings, now);
  const seatsLeft = countSeatsLeft(
    allocation.requests,
    [...allocation.allocationById.values()],
    selectSeatCounts(settings),
  );
  addWideEventFields({
    'registration.solo_seats_left': seatsLeft.solo,
    'registration.relay_seats_left': seatsLeft.relay,
  });
  return projectPublicRegistrationSettings(settings, seatsLeft);
}

export function getAllocation(allocation: EditionAllocation, requestId: string): SeatAllocation {
  const found = allocation.allocationById.get(requestId);
  if (found === undefined) throw refuseRegistration('request-not-found');
  return found;
}

export interface EditionFacts extends EditionAllocation {
  readonly settings: EditionSettings;
  readonly waivers: readonly WaiverAcceptance[];
  readonly bibByRunnerSlug: ReadonlyMap<string, number>;
}

export async function readEditionFacts(editionSlug: string, now: Date): Promise<EditionFacts> {
  const settings = await getEditionSettings(editionSlug);
  const allocation = await readEditionAllocation(settings, now);
  const waivers = await listEditionWaiverAcceptances(editionSlug);
  const runners = await listRunners(editionSlug);
  return {
    ...allocation,
    settings,
    waivers,
    bibByRunnerSlug: new Map(
      runners.flatMap((runner) =>
        runner.bib === null ? [] : [[runner.slug, runner.bib] as const],
      ),
    ),
  };
}

export function collectSignedAccountIds(waivers: readonly WaiverAcceptance[]): ReadonlySet<string> {
  return new Set(waivers.map((waiver) => waiver.accountId));
}

export async function buildTeamViews(
  teams: readonly Team[],
  requests: readonly ShotgunRequestRecord[],
  facts: Pick<EditionFacts, 'waivers' | 'settings'>,
): Promise<ReadonlyMap<string, TeamView>> {
  const members = await listMembersOfTeams(teams.map((team) => team.id));
  const accounts = await collectAccountsById(members.map((member) => member.accountId));
  const displayNameById = new Map(
    [...accounts.values()].map((account) => [account.id, account.displayName]),
  );
  const codeByTeamId = new Map(
    requests
      .filter(isRequestClaimed)
      .flatMap((request) =>
        request.teamId === null ? [] : [[request.teamId, request.paymentReference] as const],
      ),
  );
  const signed = collectSignedAccountIds(facts.waivers);
  return new Map(
    teams.map((team) => {
      const roster: TeamRoster = {
        team,
        code: codeByTeamId.get(team.id) ?? '',
        members: members.filter((member) => member.teamId === team.id),
      };
      return [
        team.id,
        projectTeamView(roster, displayNameById, signed, facts.settings.relayTeamSize),
      ] as const;
    }),
  );
}

function getRequestAmong(
  requests: readonly ShotgunRequestRecord[],
  requestId: string,
): ShotgunRequestRecord {
  const request = requests.find((candidate) => candidate.id === requestId);
  if (request === undefined) throw refuseRegistration('request-not-found');
  return request;
}

export function getClaimedRequestAmong(
  requests: readonly ShotgunRequestRecord[],
  requestId: string,
): ClaimedShotgunRequest {
  const request = getRequestAmong(requests, requestId);
  if (!isRequestClaimed(request)) throw refuseRegistration('request-unclaimed');
  return request;
}

export interface SettledRequest {
  readonly before: ShotgunRequestRecord;
  readonly after: ShotgunRequestRecord;
}

type SettleRequest = (
  edition: KeptEdition,
  request: ShotgunRequestRecord,
) => Promise<ShotgunRequestChange>;

async function getRequestForUpdateWithin(
  executor: DatabaseExecutor,
  requestId: string,
): Promise<ShotgunRequestRecord> {
  addWideEventFields({ 'registration.request_id': requestId });
  const request = await findShotgunRequestForUpdate(executor, requestId);
  if (request === null) throw refuseRegistration('request-not-found');
  return request;
}

// @FollowsBlueprint service-orchestration
export async function settleRequestOfExistingEdition(
  requestId: string,
  settle: SettleRequest,
): Promise<SettledRequest> {
  const { editionSlug } = await getRequestById(requestId);
  return runInKeptEdition(editionSlug, async (edition) => {
    const before = await getRequestForUpdateWithin(edition.executor, requestId);
    const change = await settle(edition, before);
    if (Object.keys(change).length > 0) await updateShotgunRequest(edition, before.id, change);
    addWideEventFields({ 'registration.changed': Object.keys(change) });
    return { before, after: { ...before, ...change } };
  });
}

async function hasRunnerRaced(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  if (await hasRunnerAnActivePunch(executor, editionSlug, runnerSlug)) return true;
  if (await hasRunnerAManualDidNotFinish(executor, editionSlug, runnerSlug)) return true;
  return hasRunnerAPassage(executor, editionSlug, runnerSlug);
}

async function releaseRunnerWithin(
  executor: DatabaseExecutor,
  request: ShotgunRequestRecord,
): Promise<void> {
  if (request.runnerSlug === null) return;
  await findRunnerLockedWithin(executor, request.editionSlug, request.runnerSlug);
  if (await hasRunnerRaced(executor, request.editionSlug, request.runnerSlug)) {
    throw refuseRegistration('runner-has-raced');
  }
  await removeConfirmedRunner(executor, request.editionSlug, request.runnerSlug);
}

// @FollowsBlueprint service-orchestration
export async function withdrawRequest(requestId: string, now: Date): Promise<SettledRequest> {
  return settleRequestOfExistingEdition(requestId, async (edition, request) => {
    if (request.withdrawnAt !== null) return {};
    await releaseRunnerWithin(edition.executor, request);
    return { withdrawnAt: now, runnerSlug: null };
  });
}

// @FollowsBlueprint service-orchestration
export async function refundRequest(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRequest> {
  return runInOneTransaction(async (executor) => {
    const before = await getRequestForUpdateWithin(executor, requestId);
    if (before.paymentStatus === 'refunded') return { before, after: before };
    await releaseRunnerWithin(executor, before);
    const refund = {
      paymentStatus: 'refunded',
      refundedAt: now,
      refundedByAccountId: organiserAccountId,
      runnerSlug: null,
    } as const;
    await recordRefund(executor, before.id, refund);
    addWideEventFields({ 'registration.changed': Object.keys(refund) });
    return { before, after: { ...before, ...refund } };
  });
}

export async function getRequestById(requestId: string): Promise<ShotgunRequestRecord> {
  const request = await findShotgunRequest(requestId);
  if (request === null) throw refuseRegistration('request-not-found');
  return request;
}

const EDITION_NOT_FOUND_STATUS = 404;
const NO_BIB_LEFT_STATUS = 409;

export interface RegistrationErrorAnswer {
  readonly body: { readonly error: string; readonly opensAt: string | null };
  readonly status:
    | RegistrationRefusalStatus
    | typeof EDITION_NOT_FOUND_STATUS
    | typeof NO_BIB_LEFT_STATUS;
}

export function answerRegistrationError(error: unknown): RegistrationErrorAnswer {
  if (error instanceof RegistrationRefusedError) {
    return {
      body: { error: error.reason, opensAt: error.opensAt?.toISOString() ?? null },
      status: selectHttpStatusForRefusal(error.reason),
    };
  }
  if (error instanceof EditionNotFoundError) {
    return {
      body: { error: 'edition-not-found', opensAt: null },
      status: EDITION_NOT_FOUND_STATUS,
    };
  }
  if (error instanceof NoBibLeftError) {
    return { body: { error: 'no-bib-left', opensAt: null }, status: NO_BIB_LEFT_STATUS };
  }
  throw error;
}
