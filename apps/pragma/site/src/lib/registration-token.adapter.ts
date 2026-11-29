/**
 * @Feature concert-registrations
 * @DependsOnExternal browser-local-storage
 */

import { z } from 'zod';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';

const REGISTRATION_KEY_PREFIX = 'pragma.registration.';

const storedRegistrationSchema = z.object({
  registrationId: z.string().min(1),
  editToken: z.string().min(1),
});

export type StoredRegistration = z.infer<typeof storedRegistrationSchema>;

function registrationKeyOfConcert(sessionId: string): string {
  return `${REGISTRATION_KEY_PREFIX}${sessionId}`;
}

// @FollowsBlueprint adapter-storage-keyed-by-record
export function readStoredRegistration(sessionId: string): StoredRegistration | null {
  return parseStoredRecord(
    deviceStorage.getItem(registrationKeyOfConcert(sessionId)),
    storedRegistrationSchema,
  );
}

export function rememberFirstRegistration(
  sessionId: string,
  registration: StoredRegistration,
): void {
  if (readStoredRegistration(sessionId) !== null) return;
  deviceStorage.setItem(registrationKeyOfConcert(sessionId), JSON.stringify(registration));
}

export function forgetRegistration(sessionId: string): void {
  deviceStorage.removeItem(registrationKeyOfConcert(sessionId));
}
