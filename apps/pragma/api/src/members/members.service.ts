import type { z } from 'zod';
import { pickPaletteHex } from './member-palette.utils';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  deleteMemberWithLinks,
  insertMember,
  listAllMemberInstruments,
  listInstrumentsForMember,
  listMembers,
  type MemberInstrumentLink,
  type MemberInstrumentsAssignment,
  type MemberInstrumentRow,
  type MemberPersistedShape,
  type MemberRow,
  replaceMemberInstruments,
  updateMember,
} from './members.repository';

import type { createMemberSchema, updateMemberSchema } from './members.schema';
import { getInstrumentsSorted } from '../instruments/instruments.service';
import { type MemberToolView, projectMemberForTool } from './member-tool.core';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { didClaimMemberWithin } from './members.repository';

type MemberCreateInput = z.infer<typeof createMemberSchema>;
type MemberUpdateInput = z.infer<typeof updateMemberSchema>;

export async function getMembersSortedByFirstName(): Promise<MemberRow[]> {
  const rows = await listMembers();
  addWideEventFields({ 'member.listed': rows.length });
  return rows.toSorted((left, right) => left.firstName.localeCompare(right.firstName));
}

export async function createMember(input: MemberCreateInput): Promise<MemberRow> {
  let color = input.color;
  if (color === undefined) {
    const existing = await listMembers();
    color = pickPaletteHex(existing.length);
  }
  const member = await insertMember({
    id: input.id,
    firstName: input.firstName,
    color,
    avatarS3Key: input.avatarS3Key ?? null,
    phone: input.phone ?? null,
    email: input.email ?? null,
  });
  addWideEventFields({ 'member.created_id': member.id });
  return member;
}

// @FollowsBlueprint service-crud-update
export async function patchMember(
  id: string,
  input: MemberUpdateInput,
): Promise<{ kind: 'ok'; member: MemberRow } | { kind: 'empty' } | { kind: 'not-found' }> {
  const updates: Partial<MemberPersistedShape> = {};
  if (input.firstName !== undefined) updates.firstName = input.firstName;
  if (input.color !== undefined) updates.color = input.color;
  if (input.avatarS3Key !== undefined) updates.avatarS3Key = input.avatarS3Key;
  if (input.phone !== undefined) updates.phone = input.phone;
  if (input.email !== undefined) updates.email = input.email;
  addWideEventFields({ 'member.changed_id': id, 'member.changed': Object.keys(updates) });
  if (Object.keys(updates).length === 0) return { kind: 'empty' };
  const member = await updateMember(id, updates, input.seen);
  if (member === null) return { kind: 'not-found' };
  return { kind: 'ok', member };
}

export async function removeMember(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'member.removed_id': id });
  return await deleteMemberWithLinks(id);
}

export async function getMemberInstruments(memberId: string): Promise<MemberInstrumentRow[]> {
  const rows = await listInstrumentsForMember(memberId);
  return rows.toSorted((left, right) => left.name.localeCompare(right.name));
}

// @FollowsBlueprint service-passthrough
export async function getAllMemberInstruments(): Promise<MemberInstrumentLink[]> {
  const links = await listAllMemberInstruments();
  addWideEventFields({ 'member.instruments': links.length });
  return links;
}

export type AssignInstrumentsResult =
  | { kind: 'ok'; instrumentIds: readonly string[] }
  | { kind: 'member-not-found' }
  | { kind: 'instrument-not-found' };

export async function assignInstrumentsToMember(
  memberId: string,
  assignment: MemberInstrumentsAssignment,
): Promise<AssignInstrumentsResult> {
  addWideEventFields({
    'member.changed_id': memberId,
    'member.instruments': assignment.instrumentIds.length,
  });
  const replacement = await replaceMemberInstruments(memberId, assignment);
  if (replacement.kind !== 'replaced') return replacement;
  return { kind: 'ok', instrumentIds: replacement.instrumentIds };
}

export async function getMembersForTool(): Promise<MemberToolView[]> {
  const [members, instruments] = await Promise.all([
    getMembersSortedByFirstName(),
    getInstrumentsSorted(),
  ]);
  return members.map((member) => projectMemberForTool(member, instruments));
}

export { resolveInstrumentIds, resolveMemberId } from '../instruments/instruments.service';
export { defineTool } from '../mcp/mcp.service';
