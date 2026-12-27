import { buildPaymentDeadline } from '@domain/registration-limits.core';
import { selectSweepActions } from '@domain/seat-allocation.core';
import { type EditionSettings, selectSeatCounts } from '../edition/edition-settings.core';
import { keepEditionWithin, type KeptEdition } from '../edition/edition.service';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { notifyAccounts } from '../notifications/notifications.service';
import { buildSeatHandoverFailure } from './registration-failure.core';
import {
  didExpire,
  didReleaseHolding,
  didStartHolding,
  listEditionRequests,
  runInOneTransaction,
} from './registration.repository';
import { listRequestAccountIds } from './shotgun-claim.core';
import { didDeleteLostClick } from './shotgun-claim.repository';
import type { ShotgunRequestRecord } from './registration.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export interface SettledSeats {
  readonly editionSlug: string;
  readonly lost: readonly string[];
  readonly expired: readonly string[];
  readonly seatsWon: readonly string[];
  readonly released: readonly string[];
  readonly remindPayment: readonly ShotgunRequestRecord[];
}

async function didWriteWhileKept(
  editionSlug: string,
  didWrite: (edition: KeptEdition) => Promise<boolean>,
): Promise<boolean> {
  return runInOneTransaction(async (executor) => {
    const edition = await keepEditionWithin(executor, editionSlug);
    return edition !== null && (await didWrite(edition));
  });
}

async function listWritten(
  editionSlug: string,
  requestIds: readonly string[],
  didWrite: (edition: KeptEdition, requestId: string) => Promise<boolean>,
): Promise<readonly string[]> {
  const outcomes = await Promise.all(
    requestIds.map(async (requestId) => ({
      requestId,
      isWritten: await didWriteWhileKept(editionSlug, async (edition) =>
        didWrite(edition, requestId),
      ),
    })),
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
      listRequestAccountIds(request),
      { kind: 'seat-won', requestId: request.id, deadline: buildPaymentDeadline(now) },
      { occurredAt: now, now },
    );
  }
}

export async function didGiveSeat(
  editionSlug: string,
  requestId: string,
  holdingSince: Date,
): Promise<boolean> {
  return didWriteWhileKept(editionSlug, async (edition) =>
    didStartHolding(edition, requestId, holdingSince),
  );
}

async function startHoldingFreedSeats(
  settings: EditionSettings,
  now: Date,
): Promise<readonly string[]> {
  const requests = await listEditionRequests(settings.editionSlug);
  const { startHolding } = selectSweepActions(requests, selectSeatCounts(settings), now);
  const seatsWon = await listWritten(settings.editionSlug, startHolding, async (edition, id) =>
    didStartHolding(edition, id, now),
  );
  await pushSeatsWon(listRequestsAmong(requests, seatsWon), now);
  return seatsWon;
}

// @FollowsBlueprint service-orchestration
export async function settleSeats(
  readSettings: () => Promise<EditionSettings>,
  now: Date,
): Promise<SettledSeats> {
  const settings = await readSettings();
  const requests = await listEditionRequests(settings.editionSlug);
  const actions = selectSweepActions(requests, selectSeatCounts(settings), now);
  const { editionSlug } = settings;
  const lost = await listWritten(editionSlug, actions.lose, didDeleteLostClick);
  const expired = await listWritten(editionSlug, actions.expire, async (edition, id) =>
    didExpire(edition, id, now),
  );
  const released = await listWritten(editionSlug, actions.releaseHolding, didReleaseHolding);
  const seatsWon = await startHoldingFreedSeats(await readSettings(), now);
  addWideEventFields({
    'handover.clicks_lost': lost.length,
    'handover.seats_expired': expired.length,
    'handover.seats_released': released.length,
    'handover.seats_won': seatsWon.length,
  });
  return {
    editionSlug,
    lost,
    expired,
    seatsWon,
    released,
    remindPayment: listRequestsAmong(requests, actions.remindPayment),
  };
}

// @FollowsBlueprint service-orchestration
export async function handOverSeatsWithoutFailing(
  handOver: () => Promise<SettledSeats>,
): Promise<void> {
  try {
    await handOver();
  } catch (error: unknown) {
    reportTaggedFailure(buildSeatHandoverFailure(), error);
  }
}
