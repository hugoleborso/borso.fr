export interface Read {
  readonly data: unknown;
  readonly isError: boolean;
}

// @FollowsBlueprint core-decision
export function isReadMissing(reads: readonly Read[]): boolean {
  return reads.some((read) => read.data === undefined && read.isError);
}
