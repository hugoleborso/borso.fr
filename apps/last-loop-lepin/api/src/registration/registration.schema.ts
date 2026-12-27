import { seenValuesSchema } from '@borso/shared/persistence/database/seen-change';
import { integer, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core';
import { z } from 'zod';
import { isPaymentReference } from '@domain/payment-reference.core';
import {
  MAXIMUM_CONTACT_NAME_LENGTH,
  MAXIMUM_CLICKS_PER_LOOKUP,
  MAXIMUM_LICENCE_LENGTH,
  MAXIMUM_TEAM_NAME_LENGTH,
  PHONE_PATTERN,
  REGISTRATION_KINDS,
} from '@domain/registration-limits.core';
import { editionSlugSchema } from '../edition/edition.schema';

const instant = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });

// @FollowsBlueprint schema-dsql-constraints
export const editionParticipantClaimsTable = pgTable(
  'edition_participant_claims',
  {
    editionSlug: text('edition_slug').notNull(),
    accountId: text('account_id').notNull(),
    role: text('role').notNull(),
    shotgunRequestId: text('shotgun_request_id').notNull(),
    teamId: text('team_id'),
  },
  (table) => [primaryKey({ columns: [table.editionSlug, table.accountId] })],
);

// @FollowsBlueprint schema-dsql-constraints
export const shotgunRequestsTable = pgTable('shotgun_requests', {
  id: text('id').primaryKey(),
  editionSlug: text('edition_slug').notNull(),
  accountId: text('account_id'),
  claimTokenSha256: text('claim_token_sha256'),
  claimDeadline: instant('claim_deadline'),
  pendingTeamName: text('pending_team_name'),
  kind: text('kind').notNull(),
  teamId: text('team_id'),
  requestedAt: instant('requested_at').notNull(),
  holdingSince: instant('holding_since'),
  expiredAt: instant('expired_at'),
  withdrawnAt: instant('withdrawn_at'),
  paymentMethod: text('payment_method').notNull(),
  paymentReference: text('payment_reference'),
  paymentStatus: text('payment_status').notNull(),
  transferDeclaredAt: instant('transfer_declared_at'),
  paidAt: instant('paid_at'),
  paidByAccountId: text('paid_by_account_id'),
  paidAmountCents: integer('paid_amount_cents'),
  refundedAt: instant('refunded_at'),
  refundedByAccountId: text('refunded_by_account_id'),
  runnerSlug: text('runner_slug'),
});

// @FollowsBlueprint schema-dsql-constraints
export const paymentReferenceClaimsTable = pgTable('payment_reference_claims', {
  reference: text('reference').primaryKey(),
  shotgunRequestId: text('shotgun_request_id').notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const teamsTable = pgTable('teams', {
  id: text('id').primaryKey(),
  editionSlug: text('edition_slug').notNull(),
  name: text('name').notNull(),
  captainAccountId: text('captain_account_id').notNull(),
  createdAt: instant('created_at').notNull(),
});

// @FollowsBlueprint schema-dsql-constraints
export const teamMembersTable = pgTable(
  'team_members',
  {
    teamId: text('team_id').notNull(),
    slotIndex: integer('slot_index').notNull(),
    accountId: text('account_id').notNull(),
    joinedAt: instant('joined_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.teamId, table.slotIndex] })],
);

// @FollowsBlueprint schema-dsql-constraints
export const waiverAcceptancesTable = pgTable(
  'waiver_acceptances',
  {
    editionSlug: text('edition_slug').notNull(),
    accountId: text('account_id').notNull(),
    textVersion: text('text_version').notNull(),
    textSha256: text('text_sha256').notNull(),
    acceptedAt: instant('accepted_at').notNull(),
  },
  (table) => [primaryKey({ columns: [table.editionSlug, table.accountId] })],
);

export const registrationKindSchema = z.enum(REGISTRATION_KINDS);
export const paymentStatusSchema = z.enum(['unpaid', 'declared', 'paid', 'refunded']);
export const paymentMethodSchema = z.enum(['transfer']);
export const participantRoleSchema = z.enum(['solo', 'relay-captain', 'relay-member']);

const MAXIMUM_WAIVER_VERSION_LENGTH = 40;

const phoneSchema = z.string().trim().regex(PHONE_PATTERN, 'a phone number');

export const profileInputSchema = z
  .object({
    birthDate: z.iso.date(),
    emergencyContactName: z.string().trim().min(1).max(MAXIMUM_CONTACT_NAME_LENGTH),
    emergencyContactPhone: phoneSchema,
    phone: phoneSchema.nullable(),
    licenceOrPpsNumber: z.string().trim().min(1).max(MAXIMUM_LICENCE_LENGTH).nullable(),
    seen: seenValuesSchema,
  })
  .partial();

export const shotgunRequestInputSchema = z.discriminatedUnion('kind', [
  z.object({ editionSlug: editionSlugSchema, kind: z.literal('solo') }),
  z.object({
    editionSlug: editionSlugSchema,
    kind: z.literal('relay'),
    teamName: z.string().trim().min(1).max(MAXIMUM_TEAM_NAME_LENGTH),
  }),
]);

export type ShotgunRequestInput = z.infer<typeof shotgunRequestInputSchema>;

export const editionSlugInputSchema = z.object({ editionSlug: editionSlugSchema });

export const waiverInputSchema = z.object({
  editionSlug: editionSlugSchema,
  textVersion: z.string().min(1).max(MAXIMUM_WAIVER_VERSION_LENGTH),
});

export const teamCodeParamSchema = z.object({
  code: z.string().trim().toUpperCase().refine(isPaymentReference, { message: 'a 3L- reference' }),
});

export const requestIdParamSchema = z.object({ id: z.uuid() });

const CLAIM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const claimTokenSchema = z.string().regex(CLAIM_TOKEN_PATTERN, 'a claim token');

export const claimInputSchema = z.object({ claimToken: claimTokenSchema });

export const unclaimedLookupInputSchema = z.object({
  editionSlug: editionSlugSchema,
  clicks: z
    .array(z.object({ requestId: z.uuid(), claimToken: claimTokenSchema }))
    .max(MAXIMUM_CLICKS_PER_LOOKUP),
});

export type UnclaimedLookupInput = z.infer<typeof unclaimedLookupInputSchema>;
