import { getTableName } from 'drizzle-orm';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  claimInputSchema,
  editionParticipantClaimsTable,
  paymentReferenceClaimsTable,
  profileInputSchema,
  requestIdParamSchema,
  shotgunRequestInputSchema,
  shotgunRequestsTable,
  teamCodeParamSchema,
  teamMembersTable,
  teamsTable,
  waiverAcceptancesTable,
  waiverInputSchema,
} from './registration.schema';

const PROFILE = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: null,
  licenceOrPpsNumber: null,
};

describe('registration.schema', () => {
  it('names the six registration tables', () => {
    expect(
      [
        editionParticipantClaimsTable,
        shotgunRequestsTable,
        paymentReferenceClaimsTable,
        teamsTable,
        teamMembersTable,
        waiverAcceptancesTable,
      ].map(getTableName),
    ).toEqual([
      'edition_participant_claims',
      'shotgun_requests',
      'payment_reference_claims',
      'teams',
      'team_members',
      'waiver_acceptances',
    ]);
  });

  it('holds one place per person, one account per team slot and one waiver per person by primary key', () => {
    const primaryKeyColumns = [
      editionParticipantClaimsTable,
      teamMembersTable,
      waiverAcceptancesTable,
    ].map((table) =>
      getTableConfig(table).primaryKeys.flatMap((key) => key.columns.map((column) => column.name)),
    );
    expect(primaryKeyColumns).toEqual([
      ['edition_slug', 'account_id'],
      ['team_id', 'slot_index'],
      ['edition_slug', 'account_id'],
    ]);
  });

  it('accepts a profile with a birth date and an emergency contact', () => {
    expect(profileInputSchema.safeParse(PROFILE).success).toBe(true);
    expect(profileInputSchema.safeParse({ ...PROFILE, birthDate: '12/04/1990' }).success).toBe(
      false,
    );
    expect(
      profileInputSchema.safeParse({ ...PROFILE, emergencyContactPhone: 'call me' }).success,
    ).toBe(false);
  });

  it('accepts one profile field alone, and still refuses to empty a required one', () => {
    expect(profileInputSchema.parse({ phone: null })).toEqual({ phone: null });
    expect(profileInputSchema.safeParse({ birthDate: null }).success).toBe(false);
  });

  it('asks a relay click for a team name and a solo click for none', () => {
    expect(
      shotgunRequestInputSchema.safeParse({ editionSlug: 'lepin-2027', kind: 'solo' }).success,
    ).toBe(true);
    expect(
      shotgunRequestInputSchema.safeParse({ editionSlug: 'lepin-2027', kind: 'relay' }).success,
    ).toBe(false);
    expect(
      shotgunRequestInputSchema.safeParse({
        editionSlug: 'lepin-2027',
        kind: 'relay',
        teamName: 'Les Lents',
      }).success,
    ).toBe(true);
  });

  it('reads a team code in any case and refuses what is not a reference', () => {
    expect(teamCodeParamSchema.parse({ code: '3l-k7qm' }).code).toBe('3L-K7QM');
    expect(teamCodeParamSchema.safeParse({ code: 'K7QM' }).success).toBe(false);
  });

  it('asks a waiver acceptance for the version read and a request id for a uuid', () => {
    expect(
      waiverInputSchema.safeParse({ editionSlug: 'lepin-2027', textVersion: '' }).success,
    ).toBe(false);
    expect(requestIdParamSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
  });

  it('reads a claim token of 43 base64url characters, and nothing else', () => {
    expect(claimInputSchema.safeParse({ claimToken: `${'a'.repeat(42)}-` }).success).toBe(true);
    expect(claimInputSchema.safeParse({ claimToken: 'a'.repeat(42) }).success).toBe(false);
    expect(claimInputSchema.safeParse({ claimToken: `x${'a'.repeat(43)}` }).success).toBe(false);
    expect(claimInputSchema.safeParse({ claimToken: `${'a'.repeat(42)}=` }).success).toBe(false);
  });
});
