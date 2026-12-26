/**
 * @DependsOnExternal web-push
 */

import type { NotificationCategory } from '@domain/notification-category.core';
import { describeThrownValue, listKnownTexts } from '@borso/shared/observability/thrown-value';
import {
  addWideEventFields,
  measureOutboundCall,
} from '../helpers/observability/wide-event.adapter';
import {
  deliverWebPush,
  generateVapidKeyPair,
  type PushDeliveryOutcome,
  type VapidKeys,
} from '@borso/shared/notifications/web-push';
import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import type { DatabaseExecutor } from '../database/client';
import { reportTaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { recordProductEvent } from '../helpers/observability/product-event.adapter';
import {
  buildCategoryToggles,
  buildNotificationPayload,
  type CategoryPreference,
  type CategoryToggle,
  countDelivered,
  type NotificationEvent,
  type NotificationPayload,
  type PersonalPushOutcome,
  type PushFailureReport,
  selectCategory,
  selectExpiredEndpoints,
  selectFailureReports,
  selectRecipients,
} from './notifications.core';
import {
  deletePushStateOfMemberWithin,
  deleteSubscription,
  deleteSubscriptions,
  findMemberFirstName,
  findVapidKeyPair,
  hasClaimedFirstDispatch,
  insertVapidKeyPairUnlessPresent,
  listPreferencesOfCategory,
  listPreferencesOfMember,
  listSubscriptions,
  type PushSubscriptionRow,
  savePreference,
  saveSubscription,
} from './notifications.repository';
import type { PreferencesUpdateInput, PushSubscriptionInput } from './notifications.schema';

export type { NotificationEvent, PersonalPushOutcome, WriteActor } from './notifications.core';

export type NotifyOutcome = 'no-recipients' | 'sent' | 'timed-out' | 'failed';

export interface PushAudience {
  readonly subscriptions: readonly PushSubscriptionRow[];
  readonly preferences: readonly CategoryPreference[];
}

export interface PersonalPush {
  readonly groupKey: string;
  readonly recipients: readonly PushSubscriptionRow[];
  readonly payload: NotificationPayload;
  readonly now: Date;
  readonly failureName: string;
}

const PUSH_SEND_DEADLINE_MILLISECONDS = 5_000;
const PUSH_SOCKET_TIMEOUT_MILLISECONDS = 3_000;
const VAPID_SUBJECT = 'https://pragma-music.fr';
const PUSH_SEND_FAILED = 'PushSendFailed';
const PUSH_SEND_TIMED_OUT = 'PushSendTimedOut';
const NOTIFY_BAND_FAILED = 'NotifyBandFailed';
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

export async function subscribeToPush(
  subscription: PushSubscriptionInput,
  command: { readonly memberId: string; readonly now: Date },
): Promise<void> {
  await saveSubscription({
    memberId: command.memberId,
    endpoint: subscription.endpoint,
    p256dh: subscription.keys.p256dh,
    auth: subscription.keys.auth,
    createdAt: command.now,
  });
  recordProductEvent({ event: 'push_subscription_created' });
}

export async function unsubscribeFromPush(endpoint: string): Promise<void> {
  await deleteSubscription(endpoint);
}

export async function getPreferences(memberId: string): Promise<CategoryToggle[]> {
  return buildCategoryToggles(await listPreferencesOfMember(memberId));
}

export async function updatePreference(
  memberId: string,
  input: PreferencesUpdateInput,
): Promise<CategoryToggle[]> {
  addWideEventFields({
    'push.category': input.category,
    'push.is_category_enabled': input.enabled,
  });
  await savePreference({ memberId, category: input.category, enabled: input.enabled });
  return await getPreferences(memberId);
}

export async function deletePushStateOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deletePushStateOfMemberWithin(executor, memberId);
}

async function hasClaimedOnlyDispatch(groupKey: string, now: Date): Promise<boolean> {
  try {
    return await hasClaimedFirstDispatch(groupKey, now);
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

function reportSendFailures(failures: readonly PushFailureReport[], failureName: string): void {
  for (const failure of failures) {
    const status = failure.statusCode === null ? UNKNOWN_STATUS : String(failure.statusCode);
    addWideEventFields({
      'push.failures': [failureName],
      'push.failed_hosts': [failure.host],
      'push.failed_statuses': [status],
    });
    reportTaggedFailure({
      name: failureName,
      tags: { 'push.host': failure.host, 'push.status': status },
    });
    recordProductEvent({ event: 'push_failed', status });
  }
}

async function deliverPayload(
  recipients: readonly PushSubscriptionRow[],
  payload: NotificationPayload,
  delivery: { readonly vapidKeys: VapidKeys; readonly failureName: string },
): Promise<Exclude<PersonalPushOutcome, 'already-sent'>> {
  const encodedNotification = JSON.stringify(payload);
  const outcomes = await sendWithinDeadline(
    Promise.all(
      recipients.map(
        async (recipient) =>
          await measureOutboundCall(
            'push_service',
            async () =>
              await deliverWebPush(recipient, encodedNotification, {
                vapidKeys: delivery.vapidKeys,
                subject: VAPID_SUBJECT,
                timeoutMilliseconds: PUSH_SOCKET_TIMEOUT_MILLISECONDS,
              }),
          ),
      ),
    ),
  );
  if (outcomes === null) {
    addWideEventFields({
      'push.timed_out_kinds': [payload.messageKey],
      'push.timed_out_recipient_counts': [String(recipients.length)],
    });
    reportTaggedFailure({ name: PUSH_SEND_TIMED_OUT, tags: { 'push.kind': payload.messageKey } });
    return 'timed-out';
  }
  await deleteSubscriptions(selectExpiredEndpoints(recipients, outcomes));
  reportSendFailures(selectFailureReports(recipients, outcomes), delivery.failureName);
  recordProductEvent({ event: 'push_sent', delivered: countDelivered(outcomes) });
  return 'sent';
}

async function deliverToRecipients(
  recipients: readonly PushSubscriptionRow[],
  event: NotificationEvent,
  vapidKeys: VapidKeys,
): Promise<NotifyOutcome> {
  const notification = buildNotificationPayload(
    event,
    await findMemberFirstName(event.actorMemberId),
  );
  return await deliverPayload(recipients, notification, {
    vapidKeys,
    failureName: PUSH_SEND_FAILED,
  });
}

async function notifyRecipients(event: NotificationEvent): Promise<NotifyOutcome> {
  const category = selectCategory(event);
  const { subscriptions, preferences } = await readPushAudience(category);
  const recipients = selectRecipients(subscriptions, preferences, {
    actorMemberId: event.actorMemberId,
    category,
  });
  addWideEventFields({
    'push.events': [event.kind],
    'push.recipient_counts': [String(recipients.length)],
  });
  if (recipients.length === 0) return 'no-recipients';
  return await deliverToRecipients(recipients, event, await readVapidKeys());
}

// @FollowsBlueprint service-orchestration
export async function notifyBand(event: NotificationEvent): Promise<NotifyOutcome> {
  try {
    return await notifyRecipients(event);
  } catch (error) {
    const failure = describeThrownValue(error);
    addWideEventFields({
      'push.notify_failed_kinds': [event.kind],
      'push.notify_failure_types': [failure.type],
      'push.notify_failure_codes': listKnownTexts(failure.code),
      'push.notify_failure_stacks': listKnownTexts(failure.stack),
    });
    reportTaggedFailure({ name: NOTIFY_BAND_FAILED, tags: { 'push.kind': event.kind } });
    return 'failed';
  }
}

export async function readPushAudience(category: NotificationCategory): Promise<PushAudience> {
  const [subscriptions, preferences] = await Promise.all([
    listSubscriptions(),
    listPreferencesOfCategory(category),
  ]);
  return { subscriptions, preferences };
}

export async function sendPersonalPush(push: PersonalPush): Promise<PersonalPushOutcome> {
  const vapidKeys = await readVapidKeys();
  if (!(await hasClaimedOnlyDispatch(push.groupKey, push.now))) return 'already-sent';
  return await deliverPayload(push.recipients, push.payload, {
    vapidKeys,
    failureName: push.failureName,
  });
}
