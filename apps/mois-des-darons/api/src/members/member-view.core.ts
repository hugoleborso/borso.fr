import { selectPhotoVersion } from '../photos/photo-key.core';

export interface StoredMember {
  readonly id: string;
  readonly name: string;
  readonly username: string;
  readonly goalPoints: number | null;
  readonly isAdmin: boolean;
  readonly photoKey: string | null;
}

export interface MemberView {
  readonly id: string;
  readonly pseudo: string;
  readonly goalPoints: number | null;
  readonly isAdmin: boolean;
  readonly photoVersion: string | null;
}

// @FollowsBlueprint core-projection
export function projectMember(member: StoredMember, firstAdminKey: string | null): MemberView {
  return {
    id: member.id,
    pseudo: member.name,
    goalPoints: member.goalPoints,
    isAdmin: member.isAdmin || member.username === firstAdminKey,
    photoVersion: selectPhotoVersion(member.photoKey),
  };
}

export type BoardMember = Pick<MemberView, 'id' | 'pseudo' | 'goalPoints'>;

export function projectBoardMember(member: StoredMember): BoardMember {
  return { id: member.id, pseudo: member.name, goalPoints: member.goalPoints };
}

export interface TeamMemberView extends MemberView {
  readonly isFirstAdmin: boolean;
}

export function projectTeamMember(
  member: StoredMember,
  firstAdminKey: string | null,
): TeamMemberView {
  return {
    ...projectMember(member, firstAdminKey),
    isFirstAdmin: member.username === firstAdminKey,
  };
}

export function projectTeam(
  members: readonly StoredMember[],
  firstAdminKey: string | null,
): readonly TeamMemberView[] {
  return members
    .map((member) => projectTeamMember(member, firstAdminKey))
    .toSorted((left, right) => left.pseudo.localeCompare(right.pseudo, 'fr'));
}
