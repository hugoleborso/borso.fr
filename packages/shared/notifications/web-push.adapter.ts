/**
 * @DependsOnExternal web-push
 */

import webPush from 'web-push';
import { noteOutsideWrite } from '../observability/wide-event.adapter';
import {
  buildPushRequestOptions,
  classifyPushFailure,
  DELIVERED,
  type PushDeliveryOutcome,
  type PushSigning,
  type VapidKeys,
} from './web-push.core';

export type { PushDelivery, PushDeliveryOutcome, PushUrgency, VapidKeys } from './web-push.core';

export interface PushTarget {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export type PushSender = typeof webPush.sendNotification;

export interface DeliverPushOptions extends PushSigning {
  readonly sender?: PushSender | undefined;
}

interface SenderHolder {
  chosen: PushSender | null;
}

const holder: SenderHolder = { chosen: null };

export function usePushSender(sender: PushSender | null): void {
  holder.chosen = sender;
}

export function generateVapidKeyPair(): VapidKeys {
  const generated = webPush.generateVAPIDKeys();
  return { publicKey: generated.publicKey, privateKey: generated.privateKey };
}

// @FollowsBlueprint adapter-outcome-instead-of-a-throw
export async function deliverWebPush(
  target: PushTarget,
  payload: string,
  options: DeliverPushOptions,
): Promise<PushDeliveryOutcome> {
  const sender = options.sender ?? holder.chosen ?? webPush.sendNotification.bind(webPush);
  noteOutsideWrite('web_push');
  try {
    await sender(
      { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
      payload,
      buildPushRequestOptions(options),
    );
    return DELIVERED;
  } catch (error) {
    return classifyPushFailure(error);
  }
}
