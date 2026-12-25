const PANELS_PER_ROW = 3;
const SPECTATOR_PANELS_PER_ROW = 2;
const SPECTATOR_SQUARE_TABLE = 4;

// @FollowsBlueprint core-lookup-table
export function selectPanelsPerRow(panelCount: number, isSpectating: boolean): number {
  return isSpectating && panelCount === SPECTATOR_SQUARE_TABLE
    ? SPECTATOR_PANELS_PER_ROW
    : PANELS_PER_ROW;
}
