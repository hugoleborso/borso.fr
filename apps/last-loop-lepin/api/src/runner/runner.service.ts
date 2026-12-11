import { selectFirstBib, selectLastBib } from '@domain/registration-limits.core';
import type { DatabaseExecutor } from '../database/client';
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
  listClaimedBibs,
  listRunnerParticipationsForEdition,
  listRunnersForEdition,
  runInOneTransaction,
} from './runner.repository';
import type { ConfirmedRunner, Runner, RunnerKind, RunnerParticipation } from './runner.types';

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
  const runner: Runner = {
    editionSlug: input.editionSlug,
    slug: input.slug,
    displayName: input.displayName,
    photoKey: input.photoKey ?? null,
    bib: input.bib ?? null,
  };
  await runInOneTransaction(async (executor) => {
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
  return listRunnersForEdition(editionSlug);
}

/**
 * @Blueprint service-dto-mapping
 * @BlueprintName Service DTO Mapping
 * @BlueprintUsage Use for turning a list of domain rows into DTOs when the mapper needs a value the environment holds.
 * @BlueprintDescription Reads the CDN host once into a local before the map, then calls the pure `toRunnerDto` for each row with that host as an argument. The environment is read a single time per request instead of once per runner, and the mapper stays free of `process.env` so it keeps its full coverage gate.
 */
export async function listRunnersAsDto(editionSlug: string): Promise<readonly RunnerDto[]> {
  const cdnHost = readPhotosCdnHost();
  const runners = await listRunnersForEdition(editionSlug);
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
  throw new RunnerAlreadyExistsError(`no free slug for "${runner.displayName}"`);
}

async function confirmRunnerOnce(input: ConfirmRunnerInput): Promise<ConfirmedRunner> {
  return runInOneTransaction(async (executor) => {
    const claimedBibs = await listClaimedBibs(executor, input.editionSlug);
    const bib = selectLowestFreeBib(
      claimedBibs,
      selectFirstBib(input.kind),
      selectLastBib(input.kind),
    );
    if (bib === null)
      throw new NoBibLeftError(`no ${input.kind} bib left in "${input.editionSlug}"`);
    const runner = await insertUnderFirstFreeSlug(executor, { ...input, photoKey: null, bib });
    if (!(await didClaimBib(executor, runner))) {
      throw new RunnerBibTakenError(`bib ${bib} already in edition "${input.editionSlug}"`);
    }
    return runner;
  });
}

// @FollowsBlueprint service-orchestration
export async function createConfirmedRunner(input: ConfirmRunnerInput): Promise<ConfirmedRunner> {
  for (let attempt = 1; attempt < CONFIRMATION_ATTEMPTS; attempt += 1) {
    try {
      return await confirmRunnerOnce(input);
    } catch (error) {
      if (!(error instanceof RunnerBibTakenError)) throw error;
    }
  }
  return confirmRunnerOnce(input);
}

export async function removeConfirmedRunner(
  editionSlug: string,
  runnerSlug: string,
): Promise<void> {
  await runInOneTransaction(async (executor) => {
    await deleteRunnerAndBibClaim(executor, editionSlug, runnerSlug);
  });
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
