/** @Feature setlists */

export interface PickableSong {
  readonly pickNumber: number | null;
  readonly isAlreadyIn: boolean;
  readonly isDisabled: boolean;
}

export interface PickableSongView {
  readonly isPicked: boolean;
  readonly isLocked: boolean;
}

// @FollowsBlueprint core-view-projection
export function describePickableSong(song: PickableSong): PickableSongView {
  return {
    isPicked: song.pickNumber !== null,
    isLocked: song.isDisabled || song.isAlreadyIn,
  };
}
