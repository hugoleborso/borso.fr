import { isListRead, isPartMissing, type KeptList } from './band-lists.core';

export interface BandRead<Rows> {
  readonly data: Rows | undefined;
  readonly isLoading: boolean;
  readonly errorUpdateCount: number;
  readonly error: Error | null;
}

export type ListRead = BandRead<KeptList<unknown>>;
export type Owners = string | readonly string[] | undefined;

export interface ListToWatch {
  readonly kept: KeptList<unknown> | undefined;
  readonly owners: Owners;
  readonly isRowLacking: boolean;
}

export function isListIncomplete({ kept, owners, isRowLacking }: ListToWatch): boolean {
  return isRowLacking || isPartMissing(kept, owners);
}

// @FollowsBlueprint core-projection
export function joinBandLists<Rows>(
  lists: readonly ListRead[],
  rows: Rows | undefined,
  owners: Owners,
): BandRead<Rows> {
  const missing = lists.filter(({ data }) => !isListRead(data, owners));
  return {
    data: missing.length === 0 ? rows : undefined,
    isLoading: missing.some(({ isLoading }) => isLoading),
    errorUpdateCount: Math.max(0, ...missing.map((list) => list.errorUpdateCount)),
    error: missing.find(({ error }) => error !== null)?.error ?? null,
  };
}

export function selectRowOfPage<Named extends { readonly key: string }>(
  page: Named | undefined,
): Named | null {
  return page === undefined || page.key === '' ? null : page;
}

export interface RowToRead<Row> {
  readonly lists: readonly ListRead[];
  readonly row: Row | undefined;
  readonly ownerId: string | undefined;
  readonly isLacking: boolean;
  readonly isOnline: boolean;
  readonly isReadAgain: boolean;
}

export interface RowRead<Row> {
  readonly read: BandRead<Row>;
  readonly isGone: boolean;
}

// @FollowsBlueprint core-view-projection
export function describeRowRead<Row>(facts: RowToRead<Row>): RowRead<Row> {
  const { lists, row, ownerId, isLacking, isOnline, isReadAgain } = facts;
  const { data, ...read } = joinBandLists(lists, { row }, ownerId);
  const isMissing = data !== undefined && row === undefined;
  const isAnswered = isOnline && lists.every(({ error }) => error === null);
  const isAwaited = isMissing && isLacking && isAnswered && !isReadAgain;
  return {
    read: { ...read, data: data?.row, isLoading: read.isLoading || isAwaited },
    isGone: isMissing && (!isLacking || (isAnswered && isReadAgain)),
  };
}
