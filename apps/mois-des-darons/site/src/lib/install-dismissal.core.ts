import { parseStoredRecord } from '@borso/shared/persistence/browser/stored-value';
import { z } from 'zod';

const installDismissalSchema = z.object({ isDismissed: z.boolean() });

const DISMISSED = { isDismissed: true } as const satisfies z.infer<typeof installDismissalSchema>;

// @FollowsBlueprint core-persisted-slice-parsed-not-trusted
export function isInstallDismissed(stored: string | null): boolean {
  return parseStoredRecord(stored, installDismissalSchema)?.isDismissed ?? false;
}

export function composeInstallDismissal(): string {
  return JSON.stringify(DISMISSED);
}
