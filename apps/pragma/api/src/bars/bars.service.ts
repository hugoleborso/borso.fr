import { resolveReference } from '../mcp/mcp.service';
import { type BarFilter, type BarSummary, summarizeBars } from './bar-tool.core';
import type { z } from 'zod';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import {
  type BarPersistedShape,
  type BarRow,
  deleteBar,
  findBarById,
  insertBar,
  listBars,
  updateBar,
} from './bars.repository';
import { type BarSearchOutcome, searchPlacesForBars } from './bar-search.adapter';
import type { barCreateSchema, barUpdateSchema } from './bars.schema';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

type BarCreateInput = z.infer<typeof barCreateSchema>;
type BarUpdateInput = z.infer<typeof barUpdateSchema>;

function valuesFromCreate(input: BarCreateInput): BarPersistedShape {
  return {
    name: input.name,
    status: input.status,
    notes: input.notes,
    city: input.city,
    capacity: input.capacity,
    contactName: input.contactName,
    contactEmail: input.contactEmail,
    contactPhone: input.contactPhone,
    ownerMemberId: input.ownerMemberId,
    concertMood: input.concertMood,
    availableSupport: input.availableSupport,
  };
}

function valuesFromUpdate(input: BarUpdateInput): BarPersistedShape {
  const out: BarPersistedShape = {};
  if (input.name !== undefined) out.name = input.name;
  if (input.status !== undefined) out.status = input.status;
  if (input.notes !== undefined) out.notes = input.notes;
  if (input.city !== undefined) out.city = input.city;
  if (input.capacity !== undefined) out.capacity = input.capacity;
  if (input.contactName !== undefined) out.contactName = input.contactName;
  if (input.contactEmail !== undefined) out.contactEmail = input.contactEmail;
  if (input.contactPhone !== undefined) out.contactPhone = input.contactPhone;
  if (input.ownerMemberId !== undefined) out.ownerMemberId = input.ownerMemberId;
  if (input.concertMood !== undefined) out.concertMood = input.concertMood;
  if (input.availableSupport !== undefined) out.availableSupport = input.availableSupport;
  return out;
}

export async function getBarsSortedByName(): Promise<BarRow[]> {
  const rows = await listBars();
  addWideEventFields({ 'bar.listed': rows.length });
  return rows.toSorted((left, right) => left.name.localeCompare(right.name));
}

export async function searchBarsInPlaces(query: string): Promise<BarSearchOutcome> {
  const outcome = await searchPlacesForBars(query);
  const found = outcome.kind === 'ok' ? outcome.hits.length : undefined;
  addWideEventFields({ 'bar.search_outcome': outcome.kind, 'bar.search_hits': found });
  return outcome;
}

export async function getBarById(id: string): Promise<BarRow | null> {
  addWideEventFields({ 'bar.id': id });
  return await findBarById(id);
}

export async function createBar(input: BarCreateInput): Promise<BarRow> {
  const bar = await insertBar(valuesFromCreate(input));
  addWideEventFields({ 'bar.id': bar.id, 'bar.status': bar.status });
  return bar;
}

/**
 * @Blueprint service-crud-update
 * @BlueprintName Service Patch Returning A Union
 * @BlueprintUsage Use for every partial update, so the controller maps arms to statuses instead of re-deriving why the write failed.
 * @BlueprintDescription Translates the validated body into the persisted shape, answers `empty` when that shape carries no key, calls the repository once, and answers `not-found` when no row came back. The controller reads `result.kind` and never inspects the request body a second time to tell the two failures apart.
 */
export async function patchBar(
  id: string,
  input: BarUpdateInput,
): Promise<{ kind: 'ok'; bar: BarRow } | { kind: 'empty' } | { kind: 'not-found' }> {
  const updates = valuesFromUpdate(input);
  addWideEventFields({ 'bar.id': id, 'bar.changed': Object.keys(updates) });
  if (Object.keys(updates).length === 0) return { kind: 'empty' };
  const bar = await updateBar(id, updates);
  if (bar === null) return { kind: 'not-found' };
  return { kind: 'ok', bar };
}

export async function removeBar(id: string): Promise<DeletionOutcome> {
  addWideEventFields({ 'bar.id': id });
  return await deleteBar(id);
}

export async function listBarsForTool(filter: BarFilter): Promise<BarSummary[]> {
  return summarizeBars(await getBarsSortedByName(), filter);
}

export async function resolveBarId(reference: string): Promise<string> {
  return await resolveReference('bar', reference, async () =>
    (await getBarsSortedByName()).map((bar) => ({ id: bar.id, label: bar.name })),
  );
}

export { confirmUpdate, defineDeletion, defineTool, parseToolFields } from '../mcp/mcp.service';
