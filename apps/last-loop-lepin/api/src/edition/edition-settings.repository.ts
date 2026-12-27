import { and, eq, isNotNull, lte } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import type { EditionSettings } from './edition-settings.core';
import {
  editionSettingsTable,
  organiserEmailsColumnSchema,
  stationsColumnSchema,
} from './edition-settings.schema';

function parseOrganiserEmails(organiserEmailsJson: string): readonly string[] {
  const organiserEmails: unknown = JSON.parse(organiserEmailsJson);
  return organiserEmailsColumnSchema.parse(organiserEmails);
}

function parseStations(stationsJson: string): EditionSettings['stations'] {
  const stations: unknown = JSON.parse(stationsJson);
  return stationsColumnSchema.parse(stations);
}

// @FollowsBlueprint repository-query
export async function listEveryOrganiserEmail(): Promise<readonly string[]> {
  const rows = await getDatabase()
    .select({ organiserEmails: editionSettingsTable.organiserEmails })
    .from(editionSettingsTable);
  return rows.flatMap((row) => parseOrganiserEmails(row.organiserEmails));
}

export interface OrganiserListWrite {
  readonly editionSlug: string;
  readonly organiserEmails: readonly string[];
  readonly updatedAt: Date;
  readonly updatedByAccountId: string | null;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertOrganiserEmails(write: OrganiserListWrite): Promise<void> {
  const values = {
    editionSlug: write.editionSlug,
    organiserEmails: JSON.stringify(write.organiserEmails),
    updatedAt: write.updatedAt,
    updatedByAccountId: write.updatedByAccountId,
  };
  await getDatabase()
    .insert(editionSettingsTable)
    .values(values)
    .onConflictDoUpdate({ target: editionSettingsTable.editionSlug, set: values });
}

// @FollowsBlueprint repository-row-mapper
export async function findEditionSettingsWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<EditionSettings | null> {
  const rows = await executor
    .select()
    .from(editionSettingsTable)
    .where(eq(editionSettingsTable.editionSlug, editionSlug))
    .limit(1);
  const row = rows[0];
  if (row === undefined) return null;
  return {
    ...row,
    organiserEmails: parseOrganiserEmails(row.organiserEmails),
    stations: parseStations(row.stations),
  };
}

// @FollowsBlueprint repository-row-mapper
export async function findEditionSettings(editionSlug: string): Promise<EditionSettings | null> {
  return await findEditionSettingsWithin(getDatabase(), editionSlug);
}

export interface EditionSettingsWrite extends Omit<EditionSettings, 'updatedAt'> {
  readonly updatedAt: Date;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertEditionSettingsWithin(
  executor: DatabaseExecutor,
  write: EditionSettingsWrite,
): Promise<void> {
  const values = {
    ...write,
    organiserEmails: JSON.stringify(write.organiserEmails),
    stations: JSON.stringify(write.stations),
  };
  await executor
    .insert(editionSettingsTable)
    .values(values)
    .onConflictDoUpdate({ target: editionSettingsTable.editionSlug, set: values });
}

// @FollowsBlueprint repository-idempotent-upsert
export async function upsertEditionSettings(write: EditionSettingsWrite): Promise<void> {
  await upsertEditionSettingsWithin(getDatabase(), write);
}

// @FollowsBlueprint repository-query
export async function listEditionSlugsWithOpenedShotgun(now: Date): Promise<readonly string[]> {
  const rows = await getDatabase()
    .select({ editionSlug: editionSettingsTable.editionSlug })
    .from(editionSettingsTable)
    .where(
      and(
        isNotNull(editionSettingsTable.shotgunOpensAt),
        lte(editionSettingsTable.shotgunOpensAt, now),
      ),
    );
  return rows.map((row) => row.editionSlug);
}
