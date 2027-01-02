import { randomUUID } from 'node:crypto';
import { ChangeConflictError } from '@borso/shared/persistence/database/change-conflict';
import type { DatabaseExecutor } from '../database/client';
import { hourlyTopOfLoopMs, loopIndexAt } from '@domain/race-clock.core';
import { getEdition } from '../edition/edition.service';
import type { RaceEdition } from '../edition/edition.types';
import { findRunnerLockedWithin } from '../runner/runner.service';
import { haversineDistanceMeters } from '@domain/haversine.core';

import { z } from 'zod';
import { type PunchRejectReason, validatePunchTiming } from './punch.core';
import {
  catchupPunchInputSchema,
  type CorrectPunchInput,
  createDidNotFinishInputSchema,
  createPunchInputSchema,
  selfPunchInputSchema,
} from './punch.schema';
import {
  deleteAllEditionPunchesAndDidNotFinishes,
  deleteManualDidNotFinish,
  didClaimLoop,
  didCorrectPunch,
  didInsertManualDidNotFinish,
  findActivePunchForLoop,
  findPunchById,
  hasActivePunchOfRunner,
  hasManualDidNotFinishOfRunner,
  insertPunch,
  listManualDidNotFinishesForEdition,
  listPunchesForEdition,
  markPunchVoided,
  releaseLoopClaim,
  runInOneTransaction,
} from './punch.repository';
import type { LoopPunch, ManualDidNotFinish } from './punch.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { EditionNotFoundError } from '../edition/edition.service';

// @FollowsBlueprint named-domain-error
export class PunchNotFoundError extends Error {
  override readonly name = 'PunchNotFoundError';
}

// @FollowsBlueprint named-domain-error
export class PunchConflictError extends Error {
  override readonly name = 'PunchConflictError';
  constructor(public readonly existing: LoopPunch) {
    super(`punch conflict for edition/runner/loop_index`);
  }
}

/**
 * @Blueprint named-domain-error
 * @BlueprintName Named Domain Error
 * @BlueprintUsage Use for a failure a caller has to tell apart, so the controller matches on the class rather than on the message text.
 * @BlueprintDescription Subclasses `Error` and overrides `name` with a string literal, because a subclass otherwise inherits `Error.prototype.name` and calls itself `Error`, and carries the machine readable reason as a readonly field so the controller answers with it instead of parsing the message.
 */
export class PunchRejectedError extends Error {
  override readonly name = 'PunchRejectedError';
  constructor(public readonly reason: PunchRejectReason) {
    super(`punch rejected: ${reason}`);
  }
}

export type RegisterPunchInput = z.infer<typeof createPunchInputSchema>;

async function buildConflictError(
  punch: LoopPunch,
): Promise<PunchConflictError | PunchRejectedError> {
  const existing = await findActivePunchForLoop(
    punch.editionSlug,
    punch.runnerSlug,
    punch.loopIndex,
  );
  if (existing !== null) return new PunchConflictError(existing);
  return new PunchRejectedError('already-punched-this-loop');
}

async function recordPunchUnlessLoopTaken(
  punch: LoopPunch,
  recordedByAccountId: string | null,
  alsoWithin?: (executor: DatabaseExecutor) => Promise<void>,
): Promise<LoopPunch> {
  const isRecorded = await runInOneTransaction(async (executor) => {
    const runner = await findRunnerLockedWithin(executor, punch.editionSlug, punch.runnerSlug);
    if (runner === null) throw new PunchRejectedError('runner-not-in-race');
    if (!(await didClaimLoop(executor, punch))) return false;
    await insertPunch(executor, punch, recordedByAccountId);
    await alsoWithin?.(executor);
    return true;
  });
  addWideEventFields({
    'punch.id': isRecorded ? punch.id : null,
    'punch.loop_index': punch.loopIndex,
    'punch.source': punch.source,
    'punch.is_loop_taken': !isRecorded,
    'punch.distance_from_center_m': punch.distanceFromCenterM,
    'punch.accuracy_m': punch.clientAccuracyM,
  });
  if (!isRecorded) throw await buildConflictError(punch);
  return punch;
}

/**
 * @Blueprint service-orchestration
 * @BlueprintName Service Orchestration
 * @BlueprintUsage Use for a workflow that checks a request against what it reads, then writes. The read answers the ordinary case with a named reason; a rule about rows or a row another request can write at the same moment is claimed by the write, never decided from the read. The service is the only impure layer allowed to be interesting.
 * @BlueprintDescription Reads the edition through the repository, hands it to a pure decision function in punch.core.ts, throws a named domain error when the decision rejects, and writes through the repository. A rule that depends on rows other requests can write at the same moment, here one active punch per runner and loop, is never decided from a read: the write itself claims it under a primary key in the same transaction, and losing the claim is what raises the conflict. The branches live in the core file and the uniqueness lives in the key, so the service reads as a sequence of steps.
 */
export async function registerPunch(
  input: RegisterPunchInput,
  now: Date,
  recordedByAccountId: string,
): Promise<LoopPunch> {
  const edition: RaceEdition = await getEdition(input.editionSlug);
  const validation = validatePunchTiming(edition, now);
  if (!validation.ok) throw new PunchRejectedError(validation.reason);

  return await recordPunchUnlessLoopTaken(
    {
      id: randomUUID(),
      editionSlug: input.editionSlug,
      runnerSlug: input.runnerSlug,
      loopIndex: validation.loopIndex,
      finishedAt: now,
      correctedAt: null,
      voidedAt: null,
      source: 'admin',
      clientLat: null,
      clientLng: null,
      clientAccuracyM: null,
      distanceFromCenterM: null,
      userAgent: null,
      ranByAccountId: null,
    },
    recordedByAccountId,
  );
}

export type SelfPunchInput = z.infer<typeof selfPunchInputSchema>;

export interface SelfPunchAttribution {
  readonly ranByAccountId: string | null;
  readonly recordedByAccountId: string;
  readonly userAgent: string | null;
}

export async function registerSelfPunch(
  input: SelfPunchInput,
  attribution: SelfPunchAttribution,
  now: Date,
): Promise<LoopPunch> {
  const edition: RaceEdition = await getEdition(input.editionSlug);
  const distanceFromCenter =
    input.clientLat === null || input.clientLng === null
      ? null
      : haversineDistanceMeters(
          { lat: input.clientLat, lng: input.clientLng },
          edition.gpx.startLatLng,
        );

  const validation = validatePunchTiming(edition, now);
  if (!validation.ok) throw new PunchRejectedError(validation.reason);

  return await recordPunchUnlessLoopTaken(
    {
      id: randomUUID(),
      editionSlug: input.editionSlug,
      runnerSlug: input.runnerSlug,
      loopIndex: validation.loopIndex,
      finishedAt: now,
      correctedAt: null,
      voidedAt: null,
      source: 'self',
      clientLat: input.clientLat,
      clientLng: input.clientLng,
      clientAccuracyM: input.clientAccuracyM,
      distanceFromCenterM: distanceFromCenter,
      userAgent: attribution.userAgent,
      ranByAccountId: attribution.ranByAccountId,
    },
    attribution.recordedByAccountId,
  );
}

export async function correctPunch(
  id: string,
  { finishedAt, seen }: CorrectPunchInput,
  now: Date,
  recordedByAccountId: string,
): Promise<LoopPunch> {
  addWideEventFields({ 'punch.id': id, 'punch.event': 'punch_corrected' });
  const existing = await findPunchById(id);
  if (existing === null) throw new PunchNotFoundError(id);
  const correction = { finishedAt: new Date(finishedAt), correctedAt: now };
  const seenFinishedAt = new Date(seen.finishedAt);
  const isCorrected = await didCorrectPunch(id, correction, seenFinishedAt, recordedByAccountId);
  if (!isCorrected) throw new ChangeConflictError(['finishedAt']);
  return { ...existing, ...correction };
}

export async function voidPunch(
  id: string,
  now: Date,
  recordedByAccountId: string,
): Promise<LoopPunch> {
  addWideEventFields({ 'punch.id': id, 'punch.event': 'punch_voided' });
  const existing = await findPunchById(id);
  if (existing === null) throw new PunchNotFoundError(id);
  await runInOneTransaction(async (executor) => {
    await markPunchVoided(executor, id, now, recordedByAccountId);
    await releaseLoopClaim(executor, id);
  });
  return { ...existing, voidedAt: now };
}

async function recordDidNotFinishOfRunnerInRace(didNotFinish: ManualDidNotFinish): Promise<void> {
  await runInOneTransaction(async (executor) => {
    const runner = await findRunnerLockedWithin(
      executor,
      didNotFinish.editionSlug,
      didNotFinish.runnerSlug,
    );
    if (runner === null) throw new PunchRejectedError('runner-not-in-race');
    if (!(await didInsertManualDidNotFinish(executor, didNotFinish))) {
      throw new PunchRejectedError('already-out');
    }
  });
}

export type RecordDidNotFinishInput = z.infer<typeof createDidNotFinishInputSchema>;

export async function recordManualDidNotFinish(
  input: RecordDidNotFinishInput,
  now: Date,
): Promise<ManualDidNotFinish> {
  const manualDidNotFinish: ManualDidNotFinish = { ...input, decidedAt: now };
  addWideEventFields({
    'did_not_finish.out_at_loop': input.outAtLoop,
    'did_not_finish.reason': input.reason,
  });
  await recordDidNotFinishOfRunnerInRace(manualDidNotFinish);
  return manualDidNotFinish;
}

export async function listEditionPunches(editionSlug: string): Promise<readonly LoopPunch[]> {
  const punches = await listPunchesForEdition(editionSlug);
  addWideEventFields({ 'punch.listed': punches.length });
  return punches;
}

export async function listManualDidNotFinishes(
  editionSlug: string,
): Promise<readonly ManualDidNotFinish[]> {
  return listManualDidNotFinishesForEdition(editionSlug);
}

export type CatchupPunchInput = z.infer<typeof catchupPunchInputSchema>;

function lastInstantOfLoop(edition: RaceEdition, loopIndex: number): number {
  const ONE_MILLISECOND = 1;
  return hourlyTopOfLoopMs(edition, loopIndex + 1) - ONE_MILLISECOND;
}

export async function catchupPunch(
  input: CatchupPunchInput,
  now: Date,
  recordedByAccountId: string,
): Promise<LoopPunch> {
  const edition = await getEdition(input.editionSlug);
  const currentLoopFloor = loopIndexAt(edition, now);
  if (input.loopIndex > currentLoopFloor) {
    throw new PunchRejectedError('race-not-started');
  }
  return await recordPunchUnlessLoopTaken(
    {
      id: randomUUID(),
      editionSlug: input.editionSlug,
      runnerSlug: input.runnerSlug,
      loopIndex: input.loopIndex,
      finishedAt: new Date(lastInstantOfLoop(edition, input.loopIndex)),
      correctedAt: now,
      voidedAt: null,
      source: 'admin',
      clientLat: null,
      clientLng: null,
      clientAccuracyM: null,
      distanceFromCenterM: null,
      userAgent: null,
      ranByAccountId: null,
    },
    recordedByAccountId,
    (executor) => deleteManualDidNotFinish(executor, input.editionSlug, input.runnerSlug),
  );
}

export async function clearEditionPunchHistoryWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<void> {
  await deleteAllEditionPunchesAndDidNotFinishes(executor, editionSlug);
}

export async function seedPunch(punch: LoopPunch): Promise<void> {
  await recordPunchUnlessLoopTaken(punch, null);
}

export async function seedManualDidNotFinish(didNotFinish: ManualDidNotFinish): Promise<void> {
  await recordDidNotFinishOfRunnerInRace(didNotFinish);
}

export async function hasRunnerAnActivePunch(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  return hasActivePunchOfRunner(executor, editionSlug, runnerSlug);
}

export async function hasRunnerAManualDidNotFinish(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<boolean> {
  return hasManualDidNotFinishOfRunner(executor, editionSlug, runnerSlug);
}
