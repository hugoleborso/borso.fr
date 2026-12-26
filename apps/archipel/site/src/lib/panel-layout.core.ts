const PANELS_PER_ROW = 3;
const SPECTATOR_PANELS_PER_ROW = 2;
const SPECTATOR_SQUARE_TABLE = 4;

export interface PanelLayout {
  readonly perRow: number;
  readonly isOneRowWhenShort: boolean;
}

// @FollowsBlueprint core-lookup-table
function selectPanelsPerRow(panelCount: number, isSpectating: boolean): number {
  return isSpectating && panelCount === SPECTATOR_SQUARE_TABLE
    ? SPECTATOR_PANELS_PER_ROW
    : PANELS_PER_ROW;
}

// @FollowsBlueprint core-lookup-table
export function layOutPanels(
  panelCount: number,
  { isSpectating, isStacked }: { readonly isSpectating: boolean; readonly isStacked: boolean },
): PanelLayout {
  if (isStacked) return { perRow: 1, isOneRowWhenShort: false };
  const perRow = Math.min(selectPanelsPerRow(panelCount, isSpectating), panelCount);
  return { perRow, isOneRowWhenShort: !isSpectating && panelCount > perRow };
}
