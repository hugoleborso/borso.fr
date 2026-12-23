/** @DependsOnExternal browser-local-storage */

import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';

const SESSION_MARKER_KEY = 'pragma.session-seen';
const SESSION_MARKER_VALUE = '1';
const SESSION_MEMBER_KEY = 'pragma.session-member';

export function hasSessionMarker(): boolean {
  return deviceStorage.getItem(SESSION_MARKER_KEY) === SESSION_MARKER_VALUE;
}

export function rememberSessionMarker(): void {
  deviceStorage.setItem(SESSION_MARKER_KEY, SESSION_MARKER_VALUE);
}

export function forgetSessionMarker(): void {
  deviceStorage.removeItem(SESSION_MARKER_KEY);
  forgetSessionMember();
}

export function forgetSessionMember(): void {
  deviceStorage.removeItem(SESSION_MEMBER_KEY);
}

export function readSessionMember(): string | null {
  return deviceStorage.getItem(SESSION_MEMBER_KEY);
}

export function rememberSessionMember(memberId: string): void {
  deviceStorage.setItem(SESSION_MEMBER_KEY, memberId);
}
