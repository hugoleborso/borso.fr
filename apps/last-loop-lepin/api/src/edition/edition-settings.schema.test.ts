import { getTableName } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { editionSettingsTable, organiserEmailsColumnSchema } from './edition-settings.schema';

describe('edition-settings.schema', () => {
  it('names the edition_settings table', () => {
    expect(getTableName(editionSettingsTable)).toBe('edition_settings');
  });

  it('reads the organiser emails column as a list of addresses', () => {
    expect(organiserEmailsColumnSchema.parse(['camille@example.fr'])).toEqual([
      'camille@example.fr',
    ]);
    expect(organiserEmailsColumnSchema.safeParse('camille@example.fr').success).toBe(false);
  });
});
