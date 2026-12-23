import { z } from 'zod';

const NULL_CHARACTER = '\u0000';
const YEAR_FROM_1_TO_9999 = /^[1-9]\d{0,3}$/u;

function isInstantPostgresHolds(value: string): boolean {
  return YEAR_FROM_1_TO_9999.test(String(new Date(value).getUTCFullYear()));
}

// @FollowsBlueprint schema-shared-slug
export const storedInstantSchema = z.iso
  .datetime({ offset: true })
  .refine(isInstantPostgresHolds, 'a year from 1 to 9999 only');

export const storedTextSchema = z
  .string()
  .refine((value) => !value.includes(NULL_CHARACTER), 'no null character');
