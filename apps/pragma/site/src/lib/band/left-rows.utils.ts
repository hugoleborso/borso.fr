interface RowChange<Row> {
  readonly type: string;
  readonly value: Row;
}

export interface LeftRows<Row> {
  readonly findLeft: (key: string) => Row | undefined;
  readonly noteChanges: (changes: readonly RowChange<Row>[]) => void;
}

// @FollowsBlueprint utils-pure-module
export function rememberLeftRows<Row>(keyOf: (row: Row) => string): LeftRows<Row> {
  const leftRows = new Map<string, Row>();
  return {
    findLeft: (key) => leftRows.get(key),
    noteChanges: (changes) => {
      for (const { type, value } of changes) {
        if (type === 'delete') leftRows.set(keyOf(value), value);
      }
    },
  };
}
