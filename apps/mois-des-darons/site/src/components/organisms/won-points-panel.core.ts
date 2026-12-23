interface MemberTotal {
  readonly memberId: string;
  readonly points: number;
}

// @FollowsBlueprint core-view-projection
export function findOwnTotal(
  ranking: readonly MemberTotal[] | undefined,
  memberId: string,
): number | null {
  return ranking?.find((member) => member.memberId === memberId)?.points ?? null;
}

interface DeclaredSuccess {
  readonly id: string;
  readonly declaredBy: { readonly memberId: string };
  readonly isRefused: boolean;
}

export function findOwnWin<TSuccess extends DeclaredSuccess>(
  successes: readonly TSuccess[],
  successId: string | null,
  memberId: string,
): TSuccess | null {
  const won = successes.find(
    (success) =>
      success.id === successId && success.declaredBy.memberId === memberId && !success.isRefused,
  );
  return won ?? null;
}
