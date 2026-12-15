import { collectAccountsById, getAccountWithProfile } from '../auth/auth.service';
import { getEditionSettings } from '../edition/edition-settings.service';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { buildBibLabel } from '@domain/bib-label.core';
import { notifyAccounts } from '../notifications/notifications.service';
import { createConfirmedRunner, getRunner } from '../runner/runner.service';
import { handOverFreedSeats } from './registration-sweep.service';
import {
  buildTeamViews,
  collectSignedAccountIds,
  getAllocation,
  getRequestById,
  readEditionFacts,
  refundRequest,
  refuseRegistration,
  RegistrationRefusedError,
  type SettledRequest,
  settleRequestInOneTransaction,
  withdrawRequest,
} from './registration-facts.service';
import { buildPaymentRefusal } from './registration-failure.core';
import { isRequestClaimed, listRequestAccountIds } from './shotgun-claim.core';
import {
  buildPaymentChange,
  compareAdminRows,
  isRequestPaid,
  projectAdminRegistrationRow,
  selectRunnerProfileRefusal,
  selectUnpayableRequestRefusal,
} from './registration.core';
import {
  deleteEditionRegistrations,
  findTeam,
  listEditionTeams,
  listMembersOfTeams,
} from './registration.repository';
import type {
  AdminRegistrationRow,
  RegistrationRefusal,
  ShotgunRequestRecord,
} from './registration.types';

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
  const accounts = await collectAccountsById(facts.requests.flatMap(listRequestAccountIds));
  const signed = collectSignedAccountIds(facts.waivers);
  return facts.requests
    .map((request) => {
      const owner = accounts.get(request.accountId ?? '');
      return projectAdminRegistrationRow({
        request,
        allocation: getAllocation(facts, request.id),
        displayName: owner?.displayName ?? '',
        email: owner?.email ?? '',
        team: request.teamId === null ? null : (teamViews.get(request.teamId) ?? null),
        hasSignedWaiver: signed.has(request.accountId ?? ''),
        bib:
          request.runnerSlug === null
            ? null
            : (facts.bibByRunnerSlug.get(request.runnerSlug) ?? null),
      });
    })
    .toSorted(compareAdminRows);
}

async function selectConfirmedRunnerName(request: ShotgunRequestRecord): Promise<string> {
  const team = request.teamId === null ? null : await findTeam(request.teamId);
  if (team !== null) return team.name;
  const [owner] = (await collectAccountsById(listRequestAccountIds(request))).values();
  return owner?.displayName ?? request.paymentReference;
}

export interface SettledRegistration {
  readonly requestId: string;
  readonly paymentStatus: ShotgunRequestRecord['paymentStatus'];
  readonly runnerSlug: string | null;
}

function describeSettled(request: ShotgunRequestRecord): SettledRegistration {
  return {
    requestId: request.id,
    paymentStatus: request.paymentStatus,
    runnerSlug: request.runnerSlug,
  };
}

async function listConfirmedAccountIds(request: ShotgunRequestRecord): Promise<readonly string[]> {
  if (request.teamId === null) return listRequestAccountIds(request);
  const members = await listMembersOfTeams([request.teamId]);
  return [
    ...new Set([...listRequestAccountIds(request), ...members.map((member) => member.accountId)]),
  ];
}

async function pushBibConfirmed(request: ShotgunRequestRecord, now: Date): Promise<void> {
  if (request.runnerSlug === null || request.paidAt === null) return;
  const runner = await getRunner(request.editionSlug, request.runnerSlug);
  if (runner.bib === null) return;
  await notifyAccounts(
    await listConfirmedAccountIds(request),
    {
      kind: 'bib-confirmed',
      requestId: request.id,
      paidAt: request.paidAt,
      bibLabel: buildBibLabel(runner.bib, request.kind),
    },
    { occurredAt: now, now },
  );
}

function refusePayment(reason: RegistrationRefusal): RegistrationRefusedError {
  reportTaggedFailure(buildPaymentRefusal(reason));
  return refuseRegistration(reason);
}

async function settlePayment(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRequest> {
  const pending = await getRequestById(requestId);
  const displayName = await selectConfirmedRunnerName(pending);
  const settings = await getEditionSettings(pending.editionSlug);
  const ownerProfile =
    pending.accountId === null ? null : await getAccountWithProfile(pending.accountId);
  return settleRequestInOneTransaction(requestId, async (executor, request) => {
    if (!isRequestClaimed(request)) throw refusePayment('request-unclaimed');
    const refusal = selectUnpayableRequestRefusal(request, settings);
    if (refusal !== null) throw refusePayment(refusal);
    const profileRefusal = selectRunnerProfileRefusal(ownerProfile, settings.requiresLicenceOrPps);
    if (profileRefusal !== null) throw refusePayment(profileRefusal);
    const runnerSlug =
      request.runnerSlug ??
      (
        await createConfirmedRunner(executor, {
          editionSlug: request.editionSlug,
          displayName,
          kind: request.kind,
          accountId: request.accountId,
          teamId: request.teamId,
        })
      ).slug;
    return buildPaymentChange(request, settings, {
      runnerSlug,
      paidByAccountId: organiserAccountId,
      paidAt: now,
    });
  });
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationPaid(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRegistration> {
  const { before, after } = await settlePayment(requestId, organiserAccountId, now);
  const isNewlyPaid = !isRequestPaid(before);
  if (isNewlyPaid) {
    addWideEventFields({
      'registration.event': 'bib_confirmed',
      'registration.seat_to_confirmation_ms':
        now.getTime() - (before.holdingSince ?? before.requestedAt).getTime(),
    });
  }
  await pushBibConfirmed(after, now);
  return describeSettled(after);
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationRefunded(
  requestId: string,
  organiserAccountId: string,
  now: Date,
): Promise<SettledRegistration> {
  const { after } = await refundRequest(requestId, organiserAccountId, now);
  await handOverFreedSeats(after.editionSlug, now);
  return describeSettled(after);
}

// @FollowsBlueprint service-orchestration
export async function markRegistrationWithdrawn(
  requestId: string,
  now: Date,
): Promise<SettledRegistration> {
  const { after } = await withdrawRequest(requestId, now);
  await handOverFreedSeats(after.editionSlug, now);
  return describeSettled(after);
}

export async function clearEditionRegistrations(editionSlug: string): Promise<void> {
  await deleteEditionRegistrations(editionSlug);
}
