import { buildPaymentDeadline } from '@domain/registration-limits.core';
import {
  type EditionSettings,
  getEditionSettings,
  listRegisteringEditionSlugs,
} from '../edition/edition-settings.service';
import { getEditionOrNull } from '../edition/edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { notifyAccounts, notifyShotgunOpening } from '../notifications/notifications.service';
import { isRequestClaimed, listRequestAccountIds } from './shotgun-claim.core';
import type { ShotgunRequestRecord } from './registration.types';
import { handOverSeatsWithoutFailing, settleSeats } from './seat-handover.service';

export interface EditionSweep {
  readonly editionSlug: string;
  readonly lost: readonly string[];
  readonly expired: readonly string[];
  readonly seatsWon: readonly string[];
  readonly released: readonly string[];
  readonly paymentRemindersDue: readonly string[];
}

async function pushPaymentReminders(
  requests: readonly ShotgunRequestRecord[],
  now: Date,
): Promise<void> {
  for (const request of requests.filter(isRequestClaimed)) {
    const deadline = buildPaymentDeadline(request.holdingSince ?? now);
    await notifyAccounts(
      listRequestAccountIds(request),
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

// @FollowsBlueprint service-orchestration
export async function handOverFreedSeats(editionSlug: string, now: Date): Promise<void> {
  await handOverSeatsWithoutFailing(async () =>
    settleSeats(async () => getEditionSettings(editionSlug), now),
  );
}

async function sweepEdition(
  editionSlug: string,
  editionName: string,
  now: Date,
): Promise<EditionSweep> {
  const settings = await getEditionSettings(editionSlug);
  await pushShotgunOpening(settings, editionName, now);
  const { remindPayment, ...settled } = await settleSeats(
    async () => getEditionSettings(editionSlug),
    now,
  );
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
    'registration.click_lost_count': sweeps.reduce((total, sweep) => total + sweep.lost.length, 0),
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
