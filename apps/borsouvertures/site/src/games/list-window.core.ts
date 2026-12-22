export interface ListWindow {
  start: number;
  end: number;
}

export interface ListBox {
  top: number;
  height: number;
}

const ROWS_PER_STEP = 2;
const ROWS_ABOVE = 8;
const ROWS_IN_THE_WINDOW = 32;

export function selectFirstVisibleRow(box: ListBox | undefined, rowCount: number): number {
  if (box === undefined || box.height <= 0) return 0;
  const row = Math.floor((-box.top / box.height) * rowCount);
  const lastRow = Math.max(rowCount - 1, 0);
  const visibleRow = Math.min(Math.max(row, 0), lastRow);
  return visibleRow - (visibleRow % ROWS_PER_STEP);
}

// @FollowsBlueprint core-decision
export function selectListWindow(firstVisibleRow: number, rowCount: number): ListWindow {
  const start = Math.max(firstVisibleRow - ROWS_ABOVE, 0);
  return { start, end: Math.min(start + ROWS_IN_THE_WINDOW, rowCount) };
}
