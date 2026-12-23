export interface StoredMember {
  readonly id: string;
  readonly name: string;
  readonly username: string;
  readonly goalPoints: number;
  readonly isAdmin: boolean;
}

export interface MemberView {
  readonly id: string;
  readonly pseudo: string;
  readonly goalPoints: number;
  readonly isAdmin: boolean;
}

// @FollowsBlueprint core-projection
export function projectMember(member: StoredMember, firstAdminKey: string | null): MemberView {
  return {
    id: member.id,
    pseudo: member.name,
    goalPoints: member.goalPoints,
    isAdmin: member.isAdmin || member.username === firstAdminKey,
  };
}
