export interface WrittenRow<Row> {
  readonly row: Row;
  readonly isNew: boolean;
}

// @FollowsBlueprint utils-pure-module
export async function selectWrittenRow<Row>(
  inserted: Row | undefined,
  findExisting: () => Promise<Row | null>,
): Promise<WrittenRow<Row>> {
  if (inserted !== undefined) return { row: inserted, isNew: true };
  const existing = await findExisting();
  if (existing === null) throw new Error('the row that refused the insert is gone');
  return { row: existing, isNew: false };
}
