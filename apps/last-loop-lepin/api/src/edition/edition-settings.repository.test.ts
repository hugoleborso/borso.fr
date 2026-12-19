import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import { buildDefaultEditionSettings } from './edition-settings.core';
import {
  findEditionSettings,
  listEditionSlugsWithOpenedShotgun,
  listEveryOrganiserEmail,
  upsertEditionSettings,
  upsertOrganiserEmails,
} from './edition-settings.repository';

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

  it('reads back every setting it wrote, stations included', async () => {
    const settings = {
      ...buildDefaultEditionSettings('lepin-2027'),
      shotgunOpensAt: UPDATED_AT,
      priceCents: 4_000,
      relayPriceCents: 10_000,
      stations: [{ id: 'col', name: 'Col', distanceMeters: 2_100 }],
      updatedAt: UPDATED_AT,
    };
    await upsertEditionSettings(settings);
    expect(await findEditionSettings('lepin-2027')).toEqual(settings);
    expect(await findEditionSettings('nowhere')).toBeNull();
  });

  it('reads no relay team price on a row saved without one', async () => {
    await upsertOrganiserEmails({
      editionSlug: 'lepin-2027',
      organiserEmails: ['a@example.fr'],
      updatedAt: UPDATED_AT,
      updatedByAccountId: null,
    });
    expect((await findEditionSettings('lepin-2027'))?.relayPriceCents).toBeNull();
  });

  it('lists only the editions whose shotgun has opened', async () => {
    const base = buildDefaultEditionSettings('lepin-2027');
    await upsertEditionSettings({ ...base, shotgunOpensAt: UPDATED_AT, updatedAt: UPDATED_AT });
    await upsertEditionSettings({
      ...base,
      editionSlug: 'lepin-2028',
      shotgunOpensAt: new Date('2027-12-01T00:00:00Z'),
      updatedAt: UPDATED_AT,
    });
    await upsertEditionSettings({ ...base, editionSlug: 'lepin-2029', updatedAt: UPDATED_AT });
    expect(await listEditionSlugsWithOpenedShotgun(new Date('2027-01-01T00:00:00Z'))).toEqual([
      'lepin-2027',
    ]);
  });
});
