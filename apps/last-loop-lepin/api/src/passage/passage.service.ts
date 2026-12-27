import { orderStationPassages } from '@domain/station-passage.core';
import { getEditionSettingsOfExistingEdition } from '../edition/edition-settings.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { notifyFollowers } from '../notifications/notifications.service';
import { findRunnerLockedWithin } from '../runner/runner.service';
import type { DatabaseExecutor } from '../database/client';
import {
  deleteAllEditionPassages,
  didDeletePassage,
  didInsertPassage,
  hasPassageOfRunner,
  listPassagesForEdition,
  runInOneTransaction,
} from './passage.repository';
import type { PassageKey, RecordPassageInput, StationPassage } from './passage.schema';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { EditionNotFoundError } from '../edition/edition-settings.service';

export type PassageRejectReason = 'unknown-station' | 'runner-not-in-race';

// @FollowsBlueprint named-domain-error
export class PassageRejectedError extends Error {
  override readonly name = 'PassageRejectedError';
  constructor(public readonly reason: PassageRejectReason) {
    super(`passage rejected: ${reason}`);
  }
}

// @FollowsBlueprint named-domain-error
export class PassageConflictError extends Error {
  override readonly name = 'PassageConflictError';
}

// @FollowsBlueprint named-domain-error
export class PassageNotFoundError extends Error {
  override readonly name = 'PassageNotFoundError';
}

// @FollowsBlueprint service-orchestration
export async function recordAdminPassage(
  input: RecordPassageInput,
  recordedByAccountId: string,
  now: Date,
): Promise<StationPassage> {
  const settings = await getEditionSettingsOfExistingEdition(input.editionSlug);
  const station = settings.stations.find((candidate) => candidate.id === input.stationId);
  if (station === undefined) throw new PassageRejectedError('unknown-station');
  const passage: StationPassage = {
    editionSlug: input.editionSlug,
    runnerSlug: input.runnerSlug,
    loopIndex: input.loopIndex,
    stationId: input.stationId,
    passedAt: input.passedAt === undefined ? now : new Date(input.passedAt),
    source: 'admin',
  };
  const runner = await runInOneTransaction(async (executor) => {
    const locked = await findRunnerLockedWithin(executor, input.editionSlug, input.runnerSlug);
    if (locked === null) throw new PassageRejectedError('runner-not-in-race');
    if (!(await didInsertPassage(executor, passage, recordedByAccountId, now))) {
      throw new PassageConflictError(`passage already recorded at ${input.stationId}`);
    }
    return locked;
  });
  addWideEventFields({ 'passage.station_id': station.id, 'passage.loop_index': input.loopIndex });
  await notifyFollowers(
    {
      kind: 'station-passage',
      editionSlug: passage.editionSlug,
      runnerSlug: passage.runnerSlug,
      runnerName: runner.displayName,
      stationId: station.id,
      stationName: station.name,
      loopIndex: passage.loopIndex,
      passedAt: passage.passedAt,
    },
    { occurredAt: passage.passedAt, now },
  );
  return passage;
}

export async function deletePassage(key: PassageKey): Promise<void> {
  addWideEventFields({ 'passage.station_id': key.stationId, 'passage.loop_index': key.loopIndex });
  if (!(await didDeletePassage(key))) {
    throw new PassageNotFoundError(`no passage at ${key.stationId} on loop ${key.loopIndex}`);
  }
}

export async function clearEditionPassagesWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<void> {
  await deleteAllEditionPassages(executor, editionSlug);
}

// @FollowsBlueprint service-read-model
export async function listEditionPassages(editionSlug: string): Promise<readonly StationPassage[]> {
  const [settings, passages] = await Promise.all([
    getEditionSettingsOfExistingEdition(editionSlug),
    listPassagesForEdition(editionSlug),
  ]);
  addWideEventFields({
    'passage.listed': passages.length,
    'passage.stations': settings.stations.length,
  });
  return orderStationPassages(passages, settings.stations);
}

export async function hasRunnerAPassage(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  return hasPassageOfRunner(executor, editionSlug, runnerSlug);
}
