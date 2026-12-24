/**
 * @DependsOnExternal web-push
 */

import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import {
  deliverWebPush,
  generateVapidKeyPair,
  type PushDeliveryOutcome,
} from '@borso/shared/notifications/web-push';
import { assertCompetitionIsOpen } from '../helpers/competition/competition-gate.core';
import { reportUnexpectedFailure } from '../helpers/observability/error-reporting.adapter';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import { listAdminIds } from '../members/members.service';
import {
  buildAlertPayload,
  countDelivered,
  selectExpiredEndpoints,
  selectFailureReports,
  type TaskAlert,
} from './notifications.core';
import {
  deleteSubscriptionOfMember,
  deleteSubscriptions,
  findVapidKeyPair,
  insertVapidKeyPairUnlessPresent,
  listSubscriptionsOfMembers,
  type PushSubscriptionRow,
  upsertSubscription,
  type VapidKeyPair,
} from './notifications.repository';
import type { PushSubscriptionInput } from './notifications.schema';

export { readRequestNow } from '../helpers/clock/request-clock.environment';
export { refuseInvalidInput } from '../helpers/errors/invalid-input.core';

const PUSH_SEND_DEADLINE_MILLISECONDS = 5_000;
const PUSH_SOCKET_TIMEOUT_MILLISECONDS = 3_000;
const VAPID_SUBJECT = 'https://mois-des-darons.borso.fr';
const UNKNOWN_STATUS = 'none';

async function readVapidKeyPair(): Promise<VapidKeyPair> {
  const stored = await findVapidKeyPair();
  if (stored !== null) return stored;
  await insertVapidKeyPairUnlessPresent(generateVapidKeyPair());
  const kept = await findVapidKeyPair();
  if (kept === null) throw new Error('the VAPID key pair is missing after its insert');
  return kept;
}

export async function readVapidPublicKey(): Promise<string> {
  const { publicKey } = await readVapidKeyPair();
  return publicKey;
}

// @FollowsBlueprint service-orchestration
export async function subscribeDevice(
  input: PushSubscriptionInput,
  owner: { readonly memberId: string; readonly now: Date },
): Promise<void> {
  assertCompetitionIsOpen(owner.now);
  await upsertSubscription({
    endpoint: input.endpoint,
    memberId: owner.memberId,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    createdAt: owner.now,
  });
}

export async function unsubscribeDevice(endpoint: string, memberId: string): Promise<void> {
  await deleteSubscriptionOfMember(endpoint, memberId);
}

async function sendWithinDeadline(
  send: Promise<PushDeliveryOutcome>,
): Promise<PushDeliveryOutcome> {
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_resolve, reject) => {
    deadlineTimer = setTimeout(() => {
      reject(new Error('the push services did not answer in time'));
    }, PUSH_SEND_DEADLINE_MILLISECONDS);
  });
  try {
    return await Promise.race([send, deadline]);
  } finally {
    clearTimeout(deadlineTimer);
  }
}

async function sendAlert(
  devices: readonly PushSubscriptionRow[],
  alert: TaskAlert,
): Promise<PushDeliveryOutcome[]> {
  const vapidKeys = await readVapidKeyPair();
  const alertText = JSON.stringify(buildAlertPayload(alert));
  const deliverTo = async (device: PushSubscriptionRow): Promise<PushDeliveryOutcome> =>
    await deliverWebPush(device, alertText, {
      vapidKeys,
      subject: VAPID_SUBJECT,
      urgency: 'high',
      timeoutMilliseconds: PUSH_SOCKET_TIMEOUT_MILLISECONDS,
    });
  return await Promise.all(
    devices.map(
      async (device) =>
        await measureOutboundCall(
          'push_service',
          async () => await sendWithinDeadline(deliverTo(device)),
          ({ delivery }) => delivery !== 'delivered',
        ),
    ),
  );
}

function reportFailedSends(
  devices: readonly PushSubscriptionRow[],
  outcomes: readonly PushDeliveryOutcome[],
): void {
  for (const { host, statusCode } of selectFailureReports(devices, outcomes)) {
    const status = String(statusCode ?? UNKNOWN_STATUS);
    addWideEventFields({ 'push.failed_hosts': [host], 'push.failed_statuses': [status] });
    reportUnexpectedFailure(new Error(`the push service ${host} answered ${status}`));
  }
}

// @FollowsBlueprint service-orchestration
export async function alertAdmins(alert: TaskAlert): Promise<void> {
  try {
    const devices = await listSubscriptionsOfMembers(await listAdminIds());
    if (devices.length === 0) return;
    const outcomes = await sendAlert(devices, alert);
    const expiredEndpoints = selectExpiredEndpoints(devices, outcomes);
    addWideEventFields({
      'push.recipient_count': devices.length,
      'push.delivered_count': countDelivered(outcomes),
      'push.pruned_count': expiredEndpoints.length,
    });
    reportFailedSends(devices, outcomes);
    await deleteSubscriptions(expiredEndpoints);
  } catch (error) {
    const failure = describeThrownValue(error);
    addWideEventFields({
      'push.alert_failure_type': failure.type,
      'push.alert_failure_codes': listKnownTexts(failure.code),
      'push.alert_failure_queries': listKnownTexts(failure.failedQuery),
      'push.alert_failure_stacks': listKnownTexts(failure.stack),
    });
    reportUnexpectedFailure(error);
  }
}
