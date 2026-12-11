import { orderStationPassages } from '@domain/station-passage.core';
import { getEditionSettingsOfExistingEdition } from '../edition/edition-settings.service';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';
import { notifyFollowers } from '../notifications/notifications.service';
import { getRunner, RunnerNotFoundError } from '../runner/runner.service';
import type { DatabaseExecutor } from '../database/client';
import {
  didDeletePassage,
  didInsertPassage,
  hasPassageOfRunner,
  listPassagesForEdition,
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
  const runner = await getRunner(input.editionSlug, input.runnerSlug).catch((error: unknown) => {
    if (error instanceof RunnerNotFoundError) throw new PassageRejectedError('runner-not-in-race');
    throw error;
  });

  const passage: StationPassage = {
    editionSlug: input.editionSlug,
    runnerSlug: input.runnerSlug,
    loopIndex: input.loopIndex,
    stationId: input.stationId,
    passedAt: input.passedAt === undefined ? now : new Date(input.passedAt),
    source: 'admin',
  };
  if (!(await didInsertPassage(passage, recordedByAccountId, now))) {
    throw new PassageConflictError(`passage already recorded at ${input.stationId}`);
  }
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
  if (!(await didDeletePassage(key))) {
    throw new PassageNotFoundError(`no passage at ${key.stationId} on loop ${key.loopIndex}`);
  }
}

// @FollowsBlueprint service-read-model
export async function listEditionPassages(editionSlug: string): Promise<readonly StationPassage[]> {
  const [settings, passages] = await Promise.all([
    getEditionSettingsOfExistingEdition(editionSlug),
    listPassagesForEdition(editionSlug),
  ]);
  return orderStationPassages(passages, settings.stations);
}

export async function hasRunnerAPassage(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  return hasPassageOfRunner(executor, editionSlug, runnerSlug);
}
