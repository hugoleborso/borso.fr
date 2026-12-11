import { getDatabase } from '../database/client';
import { editionSettingsTable, organiserEmailsColumnSchema } from './edition-settings.schema';

function parseOrganiserEmails(organiserEmailsJson: string): readonly string[] {
  const organiserEmails: unknown = JSON.parse(organiserEmailsJson);
  return organiserEmailsColumnSchema.parse(organiserEmails);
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
