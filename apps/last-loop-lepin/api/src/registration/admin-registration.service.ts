import { collectAccountsById } from '../auth/auth.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { buildBibLabel } from '@domain/bib-label.core';
import { notifyAccounts } from '../notifications/notifications.service';
import { createConfirmedRunner, getRunner } from '../runner/runner.service';
import {
  buildTeamViews,
  collectSignedAccountIds,
  getAllocation,
  getRequestById,
  readEditionFacts,
  refuseRegistration,
  releaseRunner,
} from './registration-facts.service';
import {
  compareAdminRows,
  projectAdminRegistrationRow,
  selectUnpayableRequestRefusal,
} from './registration.core';
import {
  deleteEditionRegistrations,
  didMarkPaid,
  didMarkRefunded,
  didWithdraw,
  findTeam,
  listEditionTeams,
  listMembersOfTeams,
  setRequestRunnerSlug,
} from './registration.repository';
import type { AdminRegistrationRow, ShotgunRequestRecord } from './registration.types';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { answerRegistrationError } from './registration-facts.service';

// @FollowsBlueprint service-read-model
export async function listRegistrations(
  editionSlug: string,
  now: Date,
): Promise<readonly AdminRegistrationRow[]> {
  const facts = await readEditionFacts(editionSlug, now);
  const teams = await listEditionTeams(editionSlug);
  const teamViews = await buildTeamViews(teams, facts.requests, facts);
  const accounts = await collectAccountsById(facts.requests.map((request) => request.accountId));
  const signed = collectSignedAccountIds(facts.waivers);
  return facts.requests
    .map((request) =>
      projectAdminRegistrationRow({
        request,
        allocation: getAllocation(facts, request.id),
        displayName: accounts.get(request.accountId)?.displayName ?? '',
        email: accounts.get(request.accountId)?.email ?? '',
        team: request.teamId === null ? null : (teamViews.get(request.teamId) ?? null),
        hasSignedWaiver: signed.has(request.accountId),
        bib:
          request.runnerSlug === null
            ? null
            : (facts.bibByRunnerSlug.get(request.runnerSlug) ?? null),
      }),
    )
    .toSorted(compareAdminRows);
}

async function selectConfirmedRunnerName(request: ShotgunRequestRecord): Promise<string> {
  const team = request.teamId === null ? null : await findTeam(request.teamId);
  if (team !== null) return team.name;
  const accounts = await collectAccountsById([request.accountId]);
  return accounts.get(request.accountId)?.displayName ?? request.paymentReference;
}

async function ensureConfirmedRunner(requestId: string): Promise<void> {
  const request = await getRequestById(requestId);
  if (request.runnerSlug !== null) return;
  const runner = await createConfirmedRunner({
    editionSlug: request.editionSlug,
    displayName: await selectConfirmedRunnerName(request),
    kind: request.kind,
    accountId: request.accountId,
    teamId: request.teamId,
  });
  await setRequestRunnerSlug(request.id, runner.slug);
}

export interface SettledRegistration {
  readonly requestId: string;
  readonly paymentStatus: ShotgunRequestRecord['paymentStatus'];
  readonly runnerSlug: string | null;
}

async function listConfirmedAccountIds(request: ShotgunRequestRecord): Promise<readonly string[]> {
  if (request.teamId === null) return [request.accountId];
  const members = await listMembersOfTeams([request.teamId]);
  return [...new Set([request.accountId, ...members.map((member) => member.accountId)])];
}

async function pushBibConfirmed(requestId: string, now: Date): Promise<void> {
  const request = await getRequestById(requestId);
  if (request.runnerSlug === null) return;
  const runner = await getRunner(request.editionSlug, request.runnerSlug);
  if (runner.bib === null) return;
  await notifyAccounts(
    await listConfirmedAccountIds(request),
    { kind: 'bib-confirmed', requestId, bibLabel: buildBibLabel(runner.bib, request.kind) },
    { occurredAt: now, now },
  );
}

async function describeSettled(requestId: string): Promise<SettledRegistration> {
  const request = await getRequestById(requestId);
  return {
    requestId: request.id,
    paymentStatus: request.paymentStatus,
    runnerSlug: request.runnerSlug,
  };
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationPaid(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRegistration> {
  const request = await getRequestById(requestId);
  const isNewlyPaid = await didMarkPaid(requestId, now, organiserAccountId);
  if (isNewlyPaid) {
    addWideEventFields({
      'registration.event': 'bib_confirmed',
      'registration.seat_to_confirmation_ms':
        now.getTime() - (request.holdingSince ?? request.requestedAt).getTime(),
    });
  } else {
    const refusal = selectUnpayableRequestRefusal(await getRequestById(requestId));
    if (refusal !== null) throw refuseRegistration(refusal);
  }
  await ensureConfirmedRunner(requestId);
  await pushBibConfirmed(requestId, now);
  return describeSettled(requestId);
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationRefunded(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRegistration> {
  await getRequestById(requestId);
  await didMarkRefunded(requestId, now, organiserAccountId);
  await releaseRunner(await getRequestById(requestId));
  return describeSettled(requestId);
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationWithdrawn(
  requestId: string,
  now: Date,
): Promise<SettledRegistration> {
  await getRequestById(requestId);
  await didWithdraw(requestId, now);
  await releaseRunner(await getRequestById(requestId));
  return describeSettled(requestId);
}

export async function clearEditionRegistrations(editionSlug: string): Promise<void> {
  await deleteEditionRegistrations(editionSlug);
}
