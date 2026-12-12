const EX_AEQUO = 'ex-aequo';

// @FollowsBlueprint utils-formatter
export function formatRank(rank: number | 'ex-aequo', exAequoLabel: string): string {
  if (rank === EX_AEQUO) return exAequoLabel;
  return `${rank}`;
}
