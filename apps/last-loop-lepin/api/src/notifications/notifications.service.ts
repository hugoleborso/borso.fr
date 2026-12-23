/**
 * @DependsOnExternal web-push
 */

import {
  deliverWebPush,
  generateVapidKeyPair,
  type PushDeliveryOutcome,
  type VapidKeys,
} from '@borso/shared/notifications/web-push';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import {
  addWideEventFields,
  countInWideEvent,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import { describeThrownValue, listKnownTexts } from '../helpers/observability/wide-event.core';
import {
  buildDeliveryKey,
  buildNotificationPayload,
  countDelivered,
  isShotgunOpeningRecent,
  type LoopFinishedMessage,
  type PushMessage,
  selectExpiredDeviceIds,
  selectFailureReports,
  type StationPassageMessage,
} from './notifications.core';
import {
  deleteFollow,
  deleteSubscriptions,
  didClaimDelivery,
  findSubscription,
  findVapidKeyPair,
  insertVapidKeyPairUnlessPresent,
  listFollowedRunnerSlugs,
  listFollowerDeviceIds,
  listSubscriptionsOfAccounts,
  listSubscriptionsOfDevices,
  listSubscriptionsWantingShotgunOpening,
  type PushSubscriptionRecord,
  saveFollow,
  saveSubscription,
} from './notifications.repository';
import type { PushSubscriptionInput } from './notifications.schema';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export type { PushMessage } from './notifications.core';

export type NotifyOutcome = 'already-sent' | 'no-recipients' | 'sent' | 'timed-out' | 'failed';

export interface DeviceSubscription {
  readonly wantsShotgunOpening: boolean;
}

export interface FollowTarget {
  readonly editionSlug: string;
  readonly runnerSlug: string;
  readonly deviceId: string;
}

export interface ShotgunOpening {
  readonly editionSlug: string;
  readonly editionName: string;
  readonly opensAt: Date;
}

const PUSH_SEND_DEADLINE_MILLISECONDS = 5_000;
const PUSH_SOCKET_TIMEOUT_MILLISECONDS = 3_000;
const VAPID_SUBJECT = 'https://last-loop-lepin.borso.fr';
const PUSH_SEND_FAILED = 'PushSendFailed';
const PUSH_SEND_TIMED_OUT = 'PushSendTimedOut';
const PUSH_NOTIFY_FAILED = 'PushNotifyFailed';
const PUSH_TAG = 'push';
const UNKNOWN_STATUS = 'none';

async function readVapidKeys(): Promise<VapidKeys> {
  const stored = await findVapidKeyPair();
  if (stored !== null) return stored;
  await insertVapidKeyPairUnlessPresent(generateVapidKeyPair());
  const kept = await findVapidKeyPair();
  if (kept === null) throw new Error('the VAPID key pair is missing after its insert');
  return kept;
}

// @FollowsBlueprint service-orchestration
export async function readVapidPublicKey(): Promise<string> {
  const vapidKeys = await readVapidKeys();
  return vapidKeys.publicKey;
}

// @FollowsBlueprint service-orchestration
export async function subscribeDevice(
  deviceId: string,
  input: PushSubscriptionInput,
  command: { readonly accountId: string | null; readonly now: Date },
): Promise<DeviceSubscription> {
  await saveSubscription({
    deviceId,
    endpoint: input.endpoint,
    p256dh: input.keys.p256dh,
    auth: input.keys.auth,
    locale: input.locale,
    accountId: command.accountId,
    wantsShotgunOpening: input.wantsShotgunOpening ?? null,
    createdAt: command.now,
  });
  addWideEventFields({ 'push.event': 'push_subscription_saved' });
  return {
    wantsShotgunOpening: (await findDeviceSubscription(deviceId))?.wantsShotgunOpening ?? false,
  };
}

// @FollowsBlueprint service-read-model
export async function findDeviceSubscription(deviceId: string): Promise<DeviceSubscription | null> {
  const subscription = await findSubscription(deviceId);
  if (subscription === null) return null;
  return { wantsShotgunOpening: subscription.wantsShotgunOpening };
}

export async function unsubscribeDevice(deviceId: string): Promise<void> {
  await deleteSubscriptions([deviceId]);
  addWideEventFields({ 'push.event': 'push_subscription_deleted' });
}

// @FollowsBlueprint service-orchestration
export async function followRunner(target: FollowTarget, now: Date): Promise<readonly string[]> {
  await saveFollow({ ...target, createdAt: now });
  addWideEventFields({ 'push.event': 'follow_saved', 'edition.slug': target.editionSlug });
  return listFollowedRunnerSlugs(target.editionSlug, target.deviceId);
}

export async function unfollowRunner(target: FollowTarget): Promise<readonly string[]> {
  await deleteFollow(target);
  addWideEventFields({ 'push.event': 'follow_deleted', 'edition.slug': target.editionSlug });
  return listFollowedRunnerSlugs(target.editionSlug, target.deviceId);
}

export async function listFollowedRunners(
  editionSlug: string,
  deviceId: string,
): Promise<readonly string[]> {
  return listFollowedRunnerSlugs(editionSlug, deviceId);
}

async function didClaimDeliveryFirst(message: PushMessage, now: Date): Promise<boolean> {
  try {
    return await didClaimDelivery(buildDeliveryKey(message), now);
  } catch (error) {
    if (isConflictAbort(error)) return false;
    throw error;
  }
}

async function sendWithinDeadline(
  sends: Promise<PushDeliveryOutcome[]>,
): Promise<PushDeliveryOutcome[] | null> {
  let deadlineTimer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    deadlineTimer = setTimeout(() => {
      resolve(null);
    }, PUSH_SEND_DEADLINE_MILLISECONDS);
  });
  try {
    return await Promise.race([sends, deadline]);
  } finally {
    clearTimeout(deadlineTimer);
  }
}

function reportSendFailures(
  recipients: readonly PushSubscriptionRecord[],
  outcomes: readonly PushDeliveryOutcome[],
  message: PushMessage,
): void {
  for (const failure of selectFailureReports(recipients, outcomes)) {
    const status = failure.statusCode === null ? UNKNOWN_STATUS : String(failure.statusCode);
    addWideEventFields({
      'push.failed_kinds': [message.kind],
      'push.failed_hosts': [failure.host],
      'push.failed_statuses': [status],
    });
    reportTaggedFailure({
      name: PUSH_SEND_FAILED,
      tags: { [PUSH_TAG]: message.kind, 'push.host': failure.host, 'push.status': status },
    });
  }
}

async function deliverMessage(
  recipients: readonly PushSubscriptionRecord[],
  message: PushMessage,
  timing: { readonly occurredAt: Date; readonly now: Date },
): Promise<NotifyOutcome> {
  const vapidKeys = await readVapidKeys();
  const outcomes = await measureOutboundCall(
    'push_service',
    async () =>
      await sendWithinDeadline(
        Promise.all(
          recipients.map(
            async (recipient) =>
              await deliverWebPush(
                recipient,
                JSON.stringify(buildNotificationPayload(message, recipient.locale)),
                {
                  vapidKeys,
                  subject: VAPID_SUBJECT,
                  urgency: 'high',
                  timeoutMilliseconds: PUSH_SOCKET_TIMEOUT_MILLISECONDS,
                },
              ),
          ),
        ),
      ),
  );
  const delayMilliseconds = timing.now.getTime() - timing.occurredAt.getTime();
  if (outcomes === null) {
    addWideEventFields({
      'push.event': 'push_failed',
      'push.timed_out_kinds': [message.kind],
      'push.delay_ms': delayMilliseconds,
    });
    reportTaggedFailure({ name: PUSH_SEND_TIMED_OUT, tags: { [PUSH_TAG]: message.kind } });
    return 'timed-out';
  }
  await deleteSubscriptions(selectExpiredDeviceIds(recipients, outcomes));
  reportSendFailures(recipients, outcomes, message);
  const delivered = countDelivered(outcomes);
  addWideEventFields({
    'push.event': delivered === outcomes.length ? 'push_sent' : 'push_failed',
    'push.sent_kinds': [message.kind],
    'push.delivered_count': delivered,
    'push.recipient_count': outcomes.length,
    'push.delay_ms': delayMilliseconds,
  });
  return 'sent';
}

async function sendOnce(
  message: PushMessage,
  listRecipients: () => Promise<readonly PushSubscriptionRecord[]>,
  timing: { readonly occurredAt: Date; readonly now: Date },
): Promise<NotifyOutcome> {
  try {
    if (!(await didClaimDeliveryFirst(message, timing.now))) return 'already-sent';
    const recipients = await listRecipients();
    countInWideEvent('push.recipients', recipients.length);
    if (recipients.length === 0) return 'no-recipients';
    return await deliverMessage(recipients, message, timing);
  } catch (error) {
    const failure = describeThrownValue(error);
    addWideEventFields({
      'push.notify_failed_kinds': [message.kind],
      'push.notify_failure_types': [failure.type],
      'push.notify_failure_codes': listKnownTexts(failure.code),
      'push.notify_failure_stacks': listKnownTexts(failure.stack),
    });
    reportTaggedFailure({ name: PUSH_NOTIFY_FAILED, tags: { [PUSH_TAG]: message.kind } });
    return 'failed';
  }
}

// @FollowsBlueprint service-orchestration
export async function notifyAccounts(
  accountIds: readonly string[],
  message: PushMessage,
  timing: { readonly occurredAt: Date; readonly now: Date },
): Promise<NotifyOutcome> {
  return sendOnce(message, async () => listSubscriptionsOfAccounts(accountIds), timing);
}

// @FollowsBlueprint service-orchestration
export async function notifyFollowers(
  message: StationPassageMessage | LoopFinishedMessage,
  timing: { readonly occurredAt: Date; readonly now: Date },
): Promise<NotifyOutcome> {
  return sendOnce(
    message,
    async () =>
      listSubscriptionsOfDevices(
        await listFollowerDeviceIds(message.editionSlug, message.runnerSlug),
      ),
    timing,
  );
}

// @FollowsBlueprint service-orchestration
export async function notifyShotgunOpening(
  opening: ShotgunOpening,
  now: Date,
): Promise<NotifyOutcome> {
  if (!isShotgunOpeningRecent(opening.opensAt, now)) return 'no-recipients';
  return sendOnce(
    { kind: 'shotgun-opened', editionSlug: opening.editionSlug, editionName: opening.editionName },
    listSubscriptionsWantingShotgunOpening,
    { occurredAt: opening.opensAt, now },
  );
}
