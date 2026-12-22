// @FollowsBlueprint utils-pure-module
export function createSnapshotReader<First, Second, Snapshot>(
  buildSnapshot: (first: First, second: Second) => Snapshot,
): (first: First, second: Second) => Snapshot {
  const holder: { last: { first: First; second: Second; snapshot: Snapshot } | null } = {
    last: null,
  };
  return (first, second) => {
    if (holder.last === null || holder.last.first !== first || holder.last.second !== second) {
      holder.last = { first, second, snapshot: buildSnapshot(first, second) };
    }
    return holder.last.snapshot;
  };
}
