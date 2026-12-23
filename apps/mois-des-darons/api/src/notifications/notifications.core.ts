import type { PushDeliveryOutcome } from '@borso/shared/notifications/web-push-outcome';

export interface TaskAlert {
  readonly taskId: string;
  readonly title: string;
}

export interface NotificationPayload {
  readonly title: string;
  readonly body: string;
  readonly url: string;
  readonly tag: string;
}

export interface PushFailureReport {
  readonly host: string;
  readonly statusCode: number | null;
}

interface PushedDevice {
  readonly endpoint: string;
}

const ALERT_TITLE = 'Nouvelle tâche au vote';

// @FollowsBlueprint core-decision
export function buildAlertPayload({ taskId, title }: TaskAlert): NotificationPayload {
  return {
    title: ALERT_TITLE,
    body: title,
    url: `/?ecran=taches&vue=au-vote&tache=${taskId}`,
    tag: `task-proposed:${taskId}`,
  };
}

export function selectExpiredEndpoints(
  devices: readonly PushedDevice[],
  outcomes: readonly PushDeliveryOutcome[],
): string[] {
  return devices
    .filter((_, index) => outcomes[index]?.delivery === 'expired')
    .map((device) => device.endpoint);
}

export function selectFailureReports(
  devices: readonly PushedDevice[],
  outcomes: readonly PushDeliveryOutcome[],
): PushFailureReport[] {
  return devices.flatMap((device, index) => {
    const outcome = outcomes[index];
    if (outcome?.delivery !== 'failed') return [];
    return [{ host: new URL(device.endpoint).host, statusCode: outcome.statusCode }];
  });
}

export function countDelivered(outcomes: readonly PushDeliveryOutcome[]): number {
  return outcomes.filter((outcome) => outcome.delivery === 'delivered').length;
}
