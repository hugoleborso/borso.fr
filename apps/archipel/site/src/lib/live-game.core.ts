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

export function isLogBehind(lastRecordRevision: number | null, viewRevision: number): boolean {
  return (lastRecordRevision ?? -1) < viewRevision;
}

export interface ClosedSocket {
  readonly isGameLeft: boolean;
  readonly isPageParked: boolean;
  readonly isLatest: boolean;
}

export function shouldReconnect({ isGameLeft, isPageParked, isLatest }: ClosedSocket): boolean {
  return isLatest && !isGameLeft && !isPageParked;
}

export function shouldCatchUp(isPageParked: boolean, visibility: DocumentVisibilityState): boolean {
  return !isPageParked && visibility === 'visible';
}
