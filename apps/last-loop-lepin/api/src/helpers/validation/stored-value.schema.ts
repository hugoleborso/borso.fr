import { z } from 'zod';

const NULL_CHARACTER = '\u0000';

function isInstantPostgresHolds(value: string): boolean {
  return new Date(value).getUTCFullYear() > 0;
}

// @FollowsBlueprint schema-shared-slug
export const storedInstantSchema = z.iso
  .datetime({ offset: true })
  .refine(isInstantPostgresHolds, 'a date after year 0 only');

export const storedTextSchema = z
  .string()
  .refine((value) => !value.includes(NULL_CHARACTER), 'no null character');
