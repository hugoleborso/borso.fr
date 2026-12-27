export type RowsById<Row> = Readonly<Record<string, Row>> | undefined;

export type FoundRow<Row> = Row | 'unread' | 'gone';

interface IdentifiedRow {
  readonly id: string;
}

// @FollowsBlueprint utils-pure-module
export function indexRows<Row extends IdentifiedRow>(rows: readonly Row[]): Record<string, Row>;
export function indexRows<Row extends IdentifiedRow>(
  rows: readonly Row[] | undefined,
): RowsById<Row>;
export function indexRows<Row extends IdentifiedRow>(
  rows: readonly Row[] | undefined,
): RowsById<Row> {
  return rows === undefined ? undefined : Object.fromEntries(rows.map((row) => [row.id, row]));
}

export function findRow<Row extends object>(rowsById: RowsById<Row>, id: string): FoundRow<Row> {
  if (rowsById === undefined) return 'unread';
  return rowsById[id] ?? 'gone';
}

export function selectKnown<Row extends object>(found: FoundRow<Row>): Row | undefined {
  return typeof found === 'string' ? undefined : found;
}

export function findKnown<Row extends object>(
  rowsById: RowsById<Row>,
  id: string | null,
): Row | undefined {
  return id === null ? undefined : selectKnown(findRow(rowsById, id));
}

export function listStillThere<Row extends object>(
  rowsById: RowsById<Row>,
  pickedIds: readonly string[],
): string[] {
  return pickedIds.filter((id) => findRow(rowsById, id) !== 'gone');
}

export function keepIfStillThere<Row extends object>(
  rowsById: RowsById<Row>,
  chosenId: string | null,
): string | null {
  // Stryker disable next-line ConditionalExpression: equivalent mutant, without this line no choice is looked up under a name no row has and comes back as no choice.
  if (chosenId === null) return null;
  return findRow(rowsById, chosenId) === 'gone' ? null : chosenId;
}
