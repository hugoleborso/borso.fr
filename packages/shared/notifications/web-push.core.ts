import { z } from 'zod';

export type PushDelivery = 'delivered' | 'expired' | 'failed';

export type PushUrgency = 'high' | 'normal';

export interface PushDeliveryOutcome {
  readonly delivery: PushDelivery;
  readonly statusCode: number | null;
}

export interface VapidKeys {
  readonly publicKey: string;
  readonly privateKey: string;
}

export interface PushSigning {
  readonly vapidKeys: VapidKeys;
  readonly subject: string;
  readonly urgency?: PushUrgency | undefined;
  readonly timeoutMilliseconds?: number | undefined;
}

export interface PushRequestOptions {
  readonly vapidDetails: {
    readonly subject: string;
    readonly publicKey: string;
    readonly privateKey: string;
  };
  readonly urgency: PushUrgency;
  readonly TTL: number;
  readonly timeout?: number;
}

const NOT_FOUND_STATUS = 404;
const GONE_STATUS = 410;
const EXPIRED_SUBSCRIPTION_STATUSES: ReadonlySet<number | null> = new Set<number | null>([
  NOT_FOUND_STATUS,
  GONE_STATUS,
]);
const TIME_TO_LIVE_SECONDS = 24 * 60 * 60;
const DEFAULT_URGENCY: PushUrgency = 'normal';

export const DELIVERED: PushDeliveryOutcome = { delivery: 'delivered', statusCode: null };

const statusCodeSchema = z.object({ statusCode: z.number() });

export function readPushFailureStatus(failure: unknown): number | null {
  const withStatus = statusCodeSchema.safeParse(failure);
  return withStatus.success ? withStatus.data.statusCode : null;
}

// @FollowsBlueprint core-decision
export function classifyPushFailure(failure: unknown): PushDeliveryOutcome {
  const statusCode = readPushFailureStatus(failure);
  const isExpired = EXPIRED_SUBSCRIPTION_STATUSES.has(statusCode);
  return { delivery: isExpired ? 'expired' : 'failed', statusCode };
}

export function buildPushRequestOptions(signing: PushSigning): PushRequestOptions {
  return {
    vapidDetails: {
      subject: signing.subject,
      publicKey: signing.vapidKeys.publicKey,
      privateKey: signing.vapidKeys.privateKey,
    },
    urgency: signing.urgency ?? DEFAULT_URGENCY,
    TTL: TIME_TO_LIVE_SECONDS,
    ...(signing.timeoutMilliseconds === undefined ? {} : { timeout: signing.timeoutMilliseconds }),
  };
}
