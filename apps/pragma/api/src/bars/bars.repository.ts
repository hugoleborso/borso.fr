import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { type DeletionOutcome, selectDeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  refuseUnseenChange,
  type SeenValues,
} from '@borso/shared/persistence/database/seen-change';
import { selectWrittenRow } from '../helpers/persistence/written-row.utils';
import {
  BAR_STATUSES,
  type AvailableSupport,
  type BarStatus,
  type ConcertMood,
} from '@domain/bar-profile.core';
import {
  availableSupportSchema,
  orderAvailableSupport,
  resolveConcertMood,
} from './bar-support.core';
import { barTable } from './bars.schema';

const barStatusSchema = z.enum(BAR_STATUSES);

// @FollowsBlueprint repository-json-column
function decodeAvailableSupportColumn(raw: string | null): AvailableSupport[] {
  if (raw === null) return [];
  const storedValue: unknown = JSON.parse(raw);
  return orderAvailableSupport(availableSupportSchema.parse(storedValue));
}

function encodeAvailableSupportColumn(supports: readonly AvailableSupport[]): string {
  return JSON.stringify(orderAvailableSupport(supports));
}

function toBarRow(row: {
  id: string;
  name: string;
  status: string;
  notes: string;
  city: string | null;
  capacity: number | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  ownerMemberId: string | null;
  concertMood: string | null;
  availableSupport: string | null;
}): BarRow {
  return {
    ...row,
    status: barStatusSchema.parse(row.status),
    concertMood: resolveConcertMood(row.concertMood),
    availableSupport: decodeAvailableSupportColumn(row.availableSupport),
  };
}

export interface BarRow {
  id: string;
  name: string;
  status: BarStatus;
  notes: string;
  city: string | null;
  capacity: number | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  ownerMemberId: string | null;
  concertMood: ConcertMood | null;
  availableSupport: AvailableSupport[];
}

// @FollowsBlueprint repository-projection
const PROJECTION = {
  id: barTable.id,
  name: barTable.name,
  status: barTable.status,
  notes: barTable.notes,
  city: barTable.city,
  capacity: barTable.capacity,
  contactName: barTable.contactName,
  contactEmail: barTable.contactEmail,
  contactPhone: barTable.contactPhone,
  ownerMemberId: barTable.ownerMemberId,
  concertMood: barTable.concertMood,
  availableSupport: barTable.availableSupport,
} as const;

export interface BarPersistedShape {
  name?: string;
  status?: BarStatus;
  notes?: string;
  city?: string | null;
  capacity?: number | null;
  contactName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  ownerMemberId?: string | null;
  concertMood?: ConcertMood | null;
  availableSupport?: readonly AvailableSupport[];
}

// @FollowsBlueprint repository-owned-transaction
export async function runInOneBarTransaction<Result>(
  work: (executor: DatabaseExecutor) => Promise<Result>,
): Promise<Result> {
  return await getDatabase().transaction(work);
}

export async function listBars(): Promise<BarRow[]> {
  const database = getDatabase();
  const rows = await database.select(PROJECTION).from(barTable);
  return rows.map(toBarRow);
}

export async function findBarById(id: string): Promise<BarRow | null> {
  const database = getDatabase();
  const rows = await database.select(PROJECTION).from(barTable).where(eq(barTable.id, id)).limit(1);
  return rows[0] === undefined ? null : toBarRow(rows[0]);
}

async function findBarWithin(executor: DatabaseExecutor, id: string): Promise<BarRow | null> {
  const rows = await executor.select(PROJECTION).from(barTable).where(eq(barTable.id, id)).limit(1);
  return rows[0] === undefined ? null : toBarRow(rows[0]);
}

// @FollowsBlueprint repository-idempotent-upsert
export async function insertBarWithin(
  executor: DatabaseExecutor,
  values: BarPersistedShape & { readonly id?: string | undefined },
): Promise<BarRow> {
  const [row] = await executor
    .insert(barTable)
    .values({
      id: values.id,
      name: values.name ?? '',
      status: values.status ?? 'lead',
      notes: values.notes ?? '',
      city: values.city ?? null,
      capacity: values.capacity ?? null,
      contactName: values.contactName ?? null,
      contactEmail: values.contactEmail ?? null,
      contactPhone: values.contactPhone ?? null,
      ownerMemberId: values.ownerMemberId ?? null,
      concertMood: values.concertMood ?? null,
      availableSupport: encodeAvailableSupportColumn(values.availableSupport ?? []),
    })
    .onConflictDoNothing({ target: barTable.id })
    .returning(PROJECTION);
  const written = await selectWrittenRow(
    row === undefined ? undefined : toBarRow(row),
    async () => await findBarWithin(executor, values.id ?? ''),
  );
  return written.row;
}

// @FollowsBlueprint repository-conditional-claim
async function findClaimedBarWithin(
  executor: DatabaseExecutor,
  id: string,
): Promise<BarRow | null> {
  const [row] = await executor
    .update(barTable)
    .set({ name: sql`${barTable.name}` })
    .where(eq(barTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : toBarRow(row);
}

export async function updateBarWithin(
  executor: DatabaseExecutor,
  id: string,
  updates: BarPersistedShape,
  seen?: SeenValues,
): Promise<BarRow | null> {
  refuseUnseenChange(seen, updates, (await findClaimedBarWithin(executor, id)) ?? {});
  const { availableSupport, ...plainUpdates } = updates;
  const [row] = await executor
    .update(barTable)
    .set({
      ...plainUpdates,
      ...(availableSupport === undefined
        ? {}
        : { availableSupport: encodeAvailableSupportColumn(availableSupport) }),
    })
    .where(eq(barTable.id, id))
    .returning(PROJECTION);
  return row === undefined ? null : toBarRow(row);
}

export async function deleteBar(id: string): Promise<DeletionOutcome> {
  const database = getDatabase();
  const deleted = await database
    .delete(barTable)
    .where(eq(barTable.id, id))
    .returning({ id: barTable.id });
  return selectDeletionOutcome(deleted.length);
}
