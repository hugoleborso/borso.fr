import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import { listEveryOrganiserEmail, upsertOrganiserEmails } from './edition-settings.repository';

const UPDATED_AT = new Date('2026-12-11T10:00:00Z');

// @FollowsBlueprint test-repository-integration
describe('edition-settings.repository', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  it('lists no organiser while no edition has settings', async () => {
    expect(await listEveryOrganiserEmail()).toEqual([]);
  });

  it('lists the organisers of every edition', async () => {
    await upsertOrganiserEmails({
      editionSlug: 'lepin-2026',
      organiserEmails: ['a@example.fr'],
      updatedAt: UPDATED_AT,
      updatedByAccountId: null,
    });
    await upsertOrganiserEmails({
      editionSlug: 'lepin-2027',
      organiserEmails: ['b@example.fr', 'c@example.fr'],
      updatedAt: UPDATED_AT,
      updatedByAccountId: 'google-sub-1',
    });
    expect([...(await listEveryOrganiserEmail())].toSorted()).toEqual([
      'a@example.fr',
      'b@example.fr',
      'c@example.fr',
    ]);
  });

  it('replaces an edition organiser list on a second write', async () => {
    const first = {
      editionSlug: 'lepin-2027',
      organiserEmails: ['a@example.fr'],
      updatedAt: UPDATED_AT,
      updatedByAccountId: null,
    };
    await upsertOrganiserEmails(first);
    await upsertOrganiserEmails({ ...first, organiserEmails: ['b@example.fr'] });
    expect(await listEveryOrganiserEmail()).toEqual(['b@example.fr']);
  });
});
