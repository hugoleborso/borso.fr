import { getAccountWithProfile } from '../auth/auth.service';
import { getEditionSettingsOfExistingEdition } from '../edition/edition-settings.service';
import { runInKeptEdition } from '../edition/edition.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import {
  buildTeamViews,
  getAllocation,
  readEditionAllocation,
  readEditionFacts,
  refuseRegistration,
} from './registration-facts.service';
import { listFreeSlotIndexes, selectTeamJoinRefusal } from './registration.core';
import {
  didClaimParticipation,
  didTakeTeamSlot,
  findShotgunRequestByReference,
  findShotgunRequestForUpdate,
  findTeam,
  listMembersOfTeams,
  listTeamMembers,
} from './registration.repository';
import type { ShotgunRequestRecord, Team, TeamMember, TeamView } from './registration.types';

async function getTeamRequest(
  code: string,
): Promise<{ request: ShotgunRequestRecord; team: Team }> {
  const request = await findShotgunRequestByReference(code);
  if (request === null) throw refuseRegistration('team-not-found');
  const team = request.teamId === null ? null : await findTeam(request.teamId);
  if (team === null) throw refuseRegistration('team-not-found');
  addWideEventFields({ 'registration.request_id': request.id, 'registration.team_id': team.id });
  return { request, team };
}

async function projectTeam(
  team: Team,
  request: ShotgunRequestRecord,
  now: Date,
): Promise<TeamView> {
  const facts = await readEditionFacts(team.editionSlug, now);
  const views = await buildTeamViews([team], [request], facts);
  const view = views.get(team.id);
  if (view === undefined) throw refuseRegistration('team-not-found');
  return view;
}

// @FollowsBlueprint service-read-model
export async function getTeamByCode(code: string, now: Date): Promise<TeamView> {
  const { request, team } = await getTeamRequest(code);
  return projectTeam(team, request, now);
}

async function takeLowestFreeSlot(
  teamId: string,
  accountId: string,
  teamSize: number,
  now: Date,
  claimParticipation: Parameters<typeof didClaimParticipation>[1],
): Promise<void> {
  await runInKeptEdition(claimParticipation.editionSlug, async (edition) => {
    const teamRequest = await findShotgunRequestForUpdate(
      edition.executor,
      claimParticipation.shotgunRequestId,
    );
    if (teamRequest?.teamId !== teamId) throw refuseRegistration('team-not-found');
    if (!(await didClaimParticipation(edition, claimParticipation))) {
      throw refuseRegistration('already-registered');
    }
    const members = await listTeamMembers(edition.executor, [teamId]);
    const freeSlots = listFreeSlotIndexes(
      members.map((member) => member.slotIndex),
      teamSize,
    );
    for (const slotIndex of freeSlots) {
      if (await didTakeTeamSlot(edition, { teamId, slotIndex, accountId, joinedAt: now })) return;
    }
    throw refuseRegistration('team-full');
  });
}

// @FollowsBlueprint service-orchestration
export async function joinTeam(accountId: string, code: string, now: Date): Promise<TeamView> {
  const { request, team } = await getTeamRequest(code);
  const settings = await getEditionSettingsOfExistingEdition(team.editionSlug);
  const account = await getAccountWithProfile(accountId);
  const allocation = getAllocation(await readEditionAllocation(settings, now), request.id);
  const refusal = selectTeamJoinRefusal({
    teamStatus: allocation.status,
    requiresLicenceOrPps: settings.requiresLicenceOrPps,
    profile: account,
  });
  if (refusal !== null) throw refuseRegistration(refusal);
  await takeLowestFreeSlot(team.id, accountId, settings.relayTeamSize, now, {
    editionSlug: team.editionSlug,
    accountId,
    role: 'relay-member',
    shotgunRequestId: request.id,
    teamId: team.id,
  });
  addWideEventFields({ 'registration.event': 'team_joined' });
  return projectTeam(team, request, now);
}

// @FollowsBlueprint service-read-model
export async function listMembersOfRelayTeams(
  teamIds: readonly string[],
): Promise<readonly TeamMember[]> {
  return listMembersOfTeams(teamIds);
}
