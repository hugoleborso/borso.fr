import { allocateSeats, type SeatAllocation } from '@domain/seat-allocation.core';
import { collectAccountsById } from '../auth/auth.service';
import {
  EditionNotFoundError,
  type EditionSettings,
  getEditionSettings,
  selectSeatCounts,
} from '../edition/edition-settings.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { listRunners, removeConfirmedRunner } from '../runner/runner.service';
import {
  projectTeamView,
  type RegistrationRefusalStatus,
  selectHttpStatusForRefusal,
  type TeamRoster,
} from './registration.core';
import {
  findShotgunRequest,
  listEditionRequests,
  listEditionWaiverAcceptances,
  listMembersOfTeams,
  setRequestRunnerSlug,
} from './registration.repository';
import type {
  RegistrationRefusal,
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

export interface EditionAllocation {
  readonly requests: readonly ShotgunRequestRecord[];
  readonly allocationById: ReadonlyMap<string, SeatAllocation>;
}

export async function readEditionAllocation(
  settings: EditionSettings,
  now: Date,
): Promise<EditionAllocation> {
  const requests = await listEditionRequests(settings.editionSlug);
  const allocations = allocateSeats(requests, selectSeatCounts(settings), now);
  return {
    requests,
    allocationById: new Map(allocations.map((allocation) => [allocation.requestId, allocation])),
  };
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
    requests.flatMap((request) =>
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

export function getRequestAmong(
  requests: readonly ShotgunRequestRecord[],
  requestId: string,
): ShotgunRequestRecord {
  const request = requests.find((candidate) => candidate.id === requestId);
  if (request === undefined) throw refuseRegistration('request-not-found');
  return request;
}

export async function releaseRunner(request: ShotgunRequestRecord): Promise<void> {
  if (request.runnerSlug === null) return;
  await removeConfirmedRunner(request.editionSlug, request.runnerSlug);
  await setRequestRunnerSlug(request.id, null);
}

export async function getRequestById(requestId: string): Promise<ShotgunRequestRecord> {
  const request = await findShotgunRequest(requestId);
  if (request === null) throw refuseRegistration('request-not-found');
  return request;
}

const EDITION_NOT_FOUND_STATUS = 404;

export interface RegistrationErrorAnswer {
  readonly body: { readonly error: string; readonly opensAt: string | null };
  readonly status: RegistrationRefusalStatus | typeof EDITION_NOT_FOUND_STATUS;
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
  throw error;
}
