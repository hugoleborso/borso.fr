import { buildPaymentDeadline } from '@domain/registration-limits.core';
import { selectSweepActions } from '@domain/seat-allocation.core';
import {
  type EditionSettings,
  getEditionSettings,
  listRegisteringEditionSlugs,
  selectSeatCounts,
} from '../edition/edition-settings.service';
import { getEditionOrNull } from '../edition/edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { notifyAccounts, notifyShotgunOpening } from '../notifications/notifications.service';
import {
  didExpire,
  didReleaseHolding,
  didStartHolding,
  listEditionRequests,
} from './registration.repository';
import type { ShotgunRequestRecord } from './registration.types';

export interface EditionSweep {
  readonly editionSlug: string;
  readonly expired: readonly string[];
  readonly seatsWon: readonly string[];
  readonly released: readonly string[];
  readonly paymentRemindersDue: readonly string[];
}

async function listWritten(
  requestIds: readonly string[],
  didWrite: (requestId: string) => Promise<boolean>,
): Promise<readonly string[]> {
  const outcomes = await Promise.all(
    requestIds.map(async (requestId) => ({ requestId, isWritten: await didWrite(requestId) })),
  );
  return outcomes.filter((outcome) => outcome.isWritten).map((outcome) => outcome.requestId);
}

function listRequestsAmong(
  requests: readonly ShotgunRequestRecord[],
  requestIds: readonly string[],
): readonly ShotgunRequestRecord[] {
  const wanted = new Set(requestIds);
  return requests.filter((request) => wanted.has(request.id));
}

async function pushSeatsWon(requests: readonly ShotgunRequestRecord[], now: Date): Promise<void> {
  for (const request of requests) {
    await notifyAccounts(
      [request.accountId],
      { kind: 'seat-won', requestId: request.id, deadline: buildPaymentDeadline(now) },
      { occurredAt: now, now },
    );
  }
}

async function pushPaymentReminders(
  requests: readonly ShotgunRequestRecord[],
  now: Date,
): Promise<void> {
  for (const request of requests) {
    const deadline = buildPaymentDeadline(request.holdingSince ?? now);
    await notifyAccounts(
      [request.accountId],
      {
        kind: 'payment-reminder',
        requestId: request.id,
        deadline,
        paymentReference: request.paymentReference,
      },
      { occurredAt: now, now },
    );
  }
}

async function pushShotgunOpening(
  settings: EditionSettings,
  editionName: string,
  now: Date,
): Promise<void> {
  if (settings.shotgunOpensAt === null) return;
  await notifyShotgunOpening(
    { editionSlug: settings.editionSlug, editionName, opensAt: settings.shotgunOpensAt },
    now,
  );
}

async function settleSeats(
  settings: EditionSettings,
  now: Date,
): Promise<
  Omit<EditionSweep, 'paymentRemindersDue'> & {
    readonly remindPayment: readonly ShotgunRequestRecord[];
  }
> {
  const requests = await listEditionRequests(settings.editionSlug);
  const actions = selectSweepActions(requests, selectSeatCounts(settings), now);
  const expired = await listWritten(actions.expire, async (id) => didExpire(id, now));
  const released = await listWritten(actions.releaseHolding, async (id) => didReleaseHolding(id));
  const seatsWon = await listWritten(actions.startHolding, async (id) => didStartHolding(id, now));
  await pushSeatsWon(listRequestsAmong(requests, seatsWon), now);
  return {
    editionSlug: settings.editionSlug,
    expired,
    seatsWon,
    released,
    remindPayment: listRequestsAmong(requests, actions.remindPayment),
  };
}

// @FollowsBlueprint service-orchestration
export async function handOverFreedSeats(editionSlug: string, now: Date): Promise<void> {
  await settleSeats(await getEditionSettings(editionSlug), now);
}

async function sweepEdition(
  editionSlug: string,
  editionName: string,
  now: Date,
): Promise<EditionSweep> {
  const settings = await getEditionSettings(editionSlug);
  await pushShotgunOpening(settings, editionName, now);
  const { remindPayment, ...settled } = await settleSeats(settings, now);
  await pushPaymentReminders(remindPayment, now);
  return { ...settled, paymentRemindersDue: remindPayment.map((request) => request.id) };
}

async function listSweptEditions(
  now: Date,
): Promise<readonly { readonly slug: string; readonly displayName: string }[]> {
  const editions = await Promise.all(
    (await listRegisteringEditionSlugs(now)).map(async (slug) => getEditionOrNull(slug)),
  );
  return editions.flatMap((edition) => (edition === null ? [] : [edition]));
}

// @FollowsBlueprint service-orchestration
export async function sweepRegistrations(now: Date): Promise<readonly EditionSweep[]> {
  const sweeps: EditionSweep[] = [];
  for (const edition of await listSweptEditions(now)) {
    sweeps.push(await sweepEdition(edition.slug, edition.displayName, now));
  }
  addWideEventFields({
    'scheduled.job': 'registration-sweep',
    'registration.edition_count': sweeps.length,
    'registration.seat_expired_count': sweeps.reduce(
      (total, sweep) => total + sweep.expired.length,
      0,
    ),
    'registration.seat_won_count': sweeps.reduce(
      (total, sweep) => total + sweep.seatsWon.length,
      0,
    ),
  });
  return sweeps;
}
