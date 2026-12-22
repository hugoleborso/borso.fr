import type { LiveMessage } from '@domain/views/live-message.types';

export interface ReceivedReaction {
  readonly id: number;
  readonly from: number | null;
  readonly reaction: Extract<LiveMessage, { kind: 'reaction' }>['reaction'];
}

export const RECONNECT_DELAY_MILLISECONDS = 1_500;
export const REACTION_SHOWN_MILLISECONDS = 2_400;
export const LOG_CATCH_UP_MILLISECONDS = 400;
export const ENTRY_TIMEOUT_MILLISECONDS = 12_000;

// @FollowsBlueprint core-decision
export function buildSocketAddress(baseUrl: string, code: string, token: string | null): string {
  const address = new URL(baseUrl);
  address.searchParams.set('code', code);
  if (token !== null) address.searchParams.set('token', token);
  return address.toString();
}

export function isPageShown(visibility: DocumentVisibilityState): boolean {
  return visibility === 'visible';
}

export function shouldWake(planKey: string, firedKey: string | null): boolean {
  return planKey !== firedKey;
}

export function isLogBehind(lastRecordRevision: number | null, viewRevision: number): boolean {
  return (lastRecordRevision ?? -1) < viewRevision;
}
