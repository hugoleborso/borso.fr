interface CorrectedPunch {
  readonly id: string;
  readonly finishedAt: string;
  readonly correctedAt: string | null;
}

// @FollowsBlueprint core-projection
export function writeCorrection<Punch extends CorrectedPunch>(
  punches: readonly Punch[],
  { id, finishedAt, correctedAt }: CorrectedPunch,
): Punch[] {
  return punches.map((punch) => (punch.id === id ? { ...punch, finishedAt, correctedAt } : punch));
}
