import type { DatabaseExecutor } from '../database/client';
import {
  readLineupNames,
  resolveInstrumentId,
  resolveMemberId,
} from '../instruments/instruments.service';
import { nameScoreChanges, nameScores } from './mastery-tool.core';
import type { DeletionOutcome } from '../helpers/persistence/deletion.core';
import type { SeenValues } from '@borso/shared/persistence/database/seen-change';
import {
  deleteMasteryDefault,
  deleteMasteryOverride,
  deleteScoreHistoryOfMember,
  deleteScoreHistoryOfSong,
  listAllMasteryOverrides,
  listAllScoreChanges,
  listMasteryDefaults,
  listMasteryOverridesForSong,
  listScoreChangesForSong,
  type MasteryDefaultRow,
  type MasteryOverrideRow,
  type MasteryScoreChangeRow,
  upsertMasteryDefault,
  upsertMasteryOverride,
} from './mastery.repository';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

/**
 * @Blueprint service-passthrough
 * @BlueprintName Service Passthrough
 * @BlueprintUsage Use when a slice has no rule to apply yet and the controller still must not import the repository.
 * @BlueprintDescription Forwards to one repository function with no branching and no reshaping, which keeps the controller-to-repository import ban intact and leaves the first business rule a place to land without moving any caller.
 */
export async function getMasteryDefaults(): Promise<MasteryDefaultRow[]> {
  const defaults = await listMasteryDefaults();
  addWideEventFields({ 'mastery.defaults': defaults.length });
  return defaults;
}

interface Seen {
  readonly seen?: SeenValues | undefined;
}

export async function saveMasteryDefault({
  seen,
  ...row
}: MasteryDefaultRow & Seen): Promise<void> {
  addWideEventFields({
    'mastery.member_id': row.memberId,
    'instrument.id': row.instrumentId,
    'mastery.score': row.score,
  });
  await upsertMasteryDefault(row, seen);
}

export async function removeMasteryDefault(
  memberId: string,
  instrumentId: string,
): Promise<DeletionOutcome> {
  addWideEventFields({ 'mastery.member_id': memberId, 'instrument.id': instrumentId });
  return await deleteMasteryDefault(memberId, instrumentId);
}

export async function getMasteryOverridesForSong(songId: string): Promise<MasteryOverrideRow[]> {
  const overrides = await listMasteryOverridesForSong(songId);
  addWideEventFields({ 'song.id': songId, 'mastery.overrides': overrides.length });
  return overrides;
}

export async function getAllMasteryOverrides(): Promise<MasteryOverrideRow[]> {
  const overrides = await listAllMasteryOverrides();
  addWideEventFields({ 'mastery.overrides': overrides.length });
  return overrides;
}

export async function getScoreHistoryOfSong(songId: string): Promise<MasteryScoreChangeRow[]> {
  const changes = await listScoreChangesForSong(songId);
  addWideEventFields({ 'song.id': songId, 'mastery.score_changes': changes.length });
  return changes;
}

// @FollowsBlueprint service-passthrough
export async function getAllScoreChanges(): Promise<MasteryScoreChangeRow[]> {
  const changes = await listAllScoreChanges();
  addWideEventFields({ 'mastery.score_changes': changes.length });
  return changes;
}

export async function saveMasteryOverride(
  { seen, ...row }: MasteryOverrideRow & Seen,
  now: Date,
): Promise<void> {
  addWideEventFields({
    'song.id': row.songId,
    'mastery.member_id': row.memberId,
    'instrument.id': row.instrumentId,
    'mastery.score': row.score,
  });
  await upsertMasteryOverride(row, now, seen);
}

export async function removeMasteryOverride(
  query: { memberId: string; instrumentId: string; songId: string },
  now: Date,
): Promise<DeletionOutcome> {
  addWideEventFields({
    'song.id': query.songId,
    'mastery.member_id': query.memberId,
    'instrument.id': query.instrumentId,
  });
  return await deleteMasteryOverride(query.memberId, query.instrumentId, query.songId, now);
}

export async function deleteScoreHistoryOfDeletedMember(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await deleteScoreHistoryOfMember(executor, memberId);
}

export async function deleteScoreHistoryOfDeletedSong(
  executor: DatabaseExecutor,
  songId: string,
): Promise<void> {
  await deleteScoreHistoryOfSong(executor, songId);
}

export interface MasteryScoreReferences {
  readonly member: string;
  readonly instrument: string;
}

async function resolveScoreKey(references: MasteryScoreReferences) {
  const [memberId, instrumentId] = await Promise.all([
    resolveMemberId(references.member),
    resolveInstrumentId(references.instrument),
  ]);
  return { memberId, instrumentId };
}

export async function writeMasteryOverride(
  references: MasteryScoreReferences & { readonly songId: string } & Seen,
  score: number | null,
  now: Date,
): Promise<DeletionOutcome | 'saved'> {
  const key = { ...(await resolveScoreKey(references)), songId: references.songId };
  if (score === null) return await removeMasteryOverride(key, now);
  await saveMasteryOverride({ ...key, score, seen: references.seen }, now);
  return 'saved';
}

export async function readSongMasteryForTool(songId: string, isHistoryIncluded: boolean) {
  const [overrides, history, names] = await Promise.all([
    getMasteryOverridesForSong(songId),
    isHistoryIncluded ? getScoreHistoryOfSong(songId) : Promise.resolve([]),
    readLineupNames(),
  ]);
  return {
    overrides: nameScores(overrides, names, undefined),
    history: isHistoryIncluded ? nameScoreChanges(history, names) : undefined,
  };
}
