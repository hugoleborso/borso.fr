import { selectFirstBib, selectLastBib } from '@domain/registration-limits.core';
import type { DatabaseExecutor } from '../database/client';
import { requireEditionWithin } from '../edition/edition.service';
import { listEditionPunches } from '../punch/punch.service';
import type { LoopPunch } from '../punch/punch.types';
import { type RunnerDto, toRunnerDto } from './runner.dto.utils';
import { readPhotosCdnHost } from './runner.environment';
import { listRunnerSlugCandidates, selectLowestFreeBib } from './runner.core';
import {
  deleteAllEditionRunners,
  deleteRunnerAndBibClaim,
  didClaimBib,
  didInsertConfirmedRunner,
  didInsertRunner,
  findRunner,
  findRunnerForUpdate,
  listClaimedBibs,
  listRunnerParticipationsForEdition,
  listRunnersForEdition,
  runInOneTransaction,
  setRunnerBib,
} from './runner.repository';
import type { ConfirmedRunner, Runner, RunnerKind, RunnerParticipation } from './runner.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export { EditionNotFoundError } from '../edition/edition.service';
export { answerInvalidInput } from '../helpers/validation/invalid-input.middleware';
export { BIB_TAKEN_REASON } from '@domain/runner-limits.core';

// @FollowsBlueprint named-domain-error
export class RunnerAlreadyExistsError extends Error {
  override readonly name = 'RunnerAlreadyExistsError';
}

// @FollowsBlueprint named-domain-error
export class RunnerBibTakenError extends Error {
  override readonly name = 'RunnerBibTakenError';
}

// @FollowsBlueprint named-domain-error
export class NoBibLeftError extends Error {
  override readonly name = 'NoBibLeftError';
}

// @FollowsBlueprint named-domain-error
export class RunnerNotFoundError extends Error {
  override readonly name = 'RunnerNotFoundError';
}

export interface CreateRunnerInput {
  readonly editionSlug: string;
  readonly slug: string;
  readonly displayName: string;
  readonly photoKey?: string | null;
  readonly bib?: number | null;
}

export async function createRunnerAsDto(input: CreateRunnerInput): Promise<RunnerDto> {
  const runner = await createRunner(input);
  return toRunnerDto(runner, readPhotosCdnHost());
}

// @FollowsBlueprint service-orchestration
export async function createRunner(input: CreateRunnerInput): Promise<Runner> {
  addWideEventFields({ 'runner.has_bib': input.bib != null });
  const runner: Runner = {
    editionSlug: input.editionSlug,
    slug: input.slug,
    displayName: input.displayName,
    photoKey: input.photoKey ?? null,
    bib: input.bib ?? null,
  };
  await runInOneTransaction(async (executor) => {
    await requireEditionWithin(executor, input.editionSlug);
    if (!(await didInsertRunner(executor, runner))) {
      throw new RunnerAlreadyExistsError(
        `runner "${input.slug}" already in edition "${input.editionSlug}"`,
      );
    }
    await claimBibUnlessTaken(executor, runner);
  });
  return runner;
}

async function claimBibUnlessTaken(executor: DatabaseExecutor, runner: Runner): Promise<void> {
  const { bib } = runner;
  if (bib === null || (await didClaimBib(executor, { ...runner, bib }))) return;
  throw new RunnerBibTakenError(`bib ${bib} already in edition "${runner.editionSlug}"`);
}

export async function getRunner(editionSlug: string, runnerSlug: string): Promise<Runner> {
  const runner = await findRunner(editionSlug, runnerSlug);
  if (runner === null) {
    throw new RunnerNotFoundError(`runner "${runnerSlug}" not found in edition "${editionSlug}"`);
  }
  return runner;
}

export async function listRunners(editionSlug: string): Promise<readonly Runner[]> {
  const runners = await listRunnersForEdition(editionSlug);
  addWideEventFields({ 'runner.listed': runners.length });
  return runners;
}

/**
 * @Blueprint service-dto-mapping
 * @BlueprintName Service DTO Mapping
 * @BlueprintUsage Use for turning a list of domain rows into DTOs when the mapper needs a value the environment holds.
 * @BlueprintDescription Reads the CDN host once into a local before the map, then calls the pure `toRunnerDto` for each row with that host as an argument. The environment is read a single time per request instead of once per runner, and the mapper stays free of `process.env` so it keeps its full coverage gate.
 */
export async function listRunnersAsDto(editionSlug: string): Promise<readonly RunnerDto[]> {
  const cdnHost = readPhotosCdnHost();
  const runners = await listRunners(editionSlug);
  return runners.map((runner) => toRunnerDto(runner, cdnHost));
}

export async function getRunnerAsDto(editionSlug: string, runnerSlug: string): Promise<RunnerDto> {
  const runner = await getRunner(editionSlug, runnerSlug);
  return toRunnerDto(runner, readPhotosCdnHost());
}

export async function listPunchesForRunner(
  editionSlug: string,
  runnerSlug: string,
): Promise<readonly LoopPunch[]> {
  const allPunches = await listEditionPunches(editionSlug);
  return allPunches
    .filter((punch) => punch.runnerSlug === runnerSlug)
    .toSorted((left, right) => left.loopIndex - right.loopIndex);
}

export async function clearEditionRoster(
  executor: DatabaseExecutor,
  editionSlug: string,
): Promise<void> {
  await deleteAllEditionRunners(executor, editionSlug);
}

export async function clearEditionRunners(editionSlug: string): Promise<void> {
  await runInOneTransaction(async (executor) => {
    await deleteAllEditionRunners(executor, editionSlug);
  });
}

export async function seedRunner(runner: Runner): Promise<void> {
  await runInOneTransaction(async (executor) => {
    if (!(await didInsertRunner(executor, runner))) return;
    await claimBibUnlessTaken(executor, runner);
  });
}

const SLUG_CANDIDATES_PER_NAME = 50;
const CONFIRMATION_ATTEMPTS = 5;

export interface ConfirmRunnerInput {
  readonly editionSlug: string;
  readonly displayName: string;
  readonly kind: RunnerKind;
  readonly accountId: string;
  readonly teamId: string | null;
}

async function insertUnderFirstFreeSlug(
  executor: DatabaseExecutor,
  runner: Omit<ConfirmedRunner, 'slug'>,
): Promise<ConfirmedRunner> {
  for (const slug of listRunnerSlugCandidates(runner.displayName, SLUG_CANDIDATES_PER_NAME)) {
    const candidate = { ...runner, slug };
    if (await didInsertConfirmedRunner(executor, candidate)) return candidate;
  }
  throw new RunnerAlreadyExistsError(`no free slug left in edition "${runner.editionSlug}"`);
}

function selectFreeBib(input: ConfirmRunnerInput, takenBibs: readonly number[]): number {
  const bib = selectLowestFreeBib(takenBibs, selectFirstBib(input.kind), selectLastBib(input.kind));
  if (bib === null) throw new NoBibLeftError(`no ${input.kind} bib left in "${input.editionSlug}"`);
  return bib;
}

async function claimLowestFreeBib(
  executor: DatabaseExecutor,
  input: ConfirmRunnerInput,
  runner: ConfirmedRunner,
  takenBibs: readonly number[],
  attemptsLeft: number,
): Promise<ConfirmedRunner> {
  if (await didClaimBib(executor, runner)) return runner;
  if (attemptsLeft <= 1) {
    throw new RunnerBibTakenError(`bib ${runner.bib} already in edition "${input.editionSlug}"`);
  }
  const stillTaken = [...takenBibs, runner.bib];
  const next = { ...runner, bib: selectFreeBib(input, stillTaken) };
  await setRunnerBib(executor, next);
  return claimLowestFreeBib(executor, input, next, stillTaken, attemptsLeft - 1);
}

// @FollowsBlueprint service-orchestration
export async function createConfirmedRunner(
  executor: DatabaseExecutor,
  input: ConfirmRunnerInput,
): Promise<ConfirmedRunner> {
  const takenBibs = await listClaimedBibs(executor, input.editionSlug);
  addWideEventFields({ 'runner.kind': input.kind, 'runner.claimed_bibs': takenBibs.length });
  const runner = await insertUnderFirstFreeSlug(executor, {
    ...input,
    photoKey: null,
    bib: selectFreeBib(input, takenBibs),
  });
  return claimLowestFreeBib(executor, input, runner, takenBibs, CONFIRMATION_ATTEMPTS);
}

export async function findRunnerLockedWithin(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<Runner | null> {
  return findRunnerForUpdate(executor, editionSlug, runnerSlug);
}

export async function removeConfirmedRunner(
  executor: DatabaseExecutor,
  editionSlug: string,
  runnerSlug: string,
): Promise<void> {
  await deleteRunnerAndBibClaim(executor, editionSlug, runnerSlug);
}

// @FollowsBlueprint service-read-model
export async function listRunnerParticipations(
  editionSlug: string,
): Promise<readonly RunnerParticipation[]> {
  return listRunnerParticipationsForEdition(editionSlug);
}

export async function getRunnerParticipation(
  editionSlug: string,
  runnerSlug: string,
): Promise<RunnerParticipation> {
  const participations = await listRunnerParticipationsForEdition(editionSlug);
  const participation = participations.find((candidate) => candidate.slug === runnerSlug);
  if (participation === undefined) {
    throw new RunnerNotFoundError(`runner "${runnerSlug}" not found in edition "${editionSlug}"`);
  }
  return participation;
}
