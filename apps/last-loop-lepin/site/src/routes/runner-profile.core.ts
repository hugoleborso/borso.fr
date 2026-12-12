import type { RunnerStatusDto } from '../lib/race.types';

const EX_AEQUO = 'ex-aequo';

export type RunnerStandingKind = 'in-race' | 'finisher' | 'did-not-finish' | 'did-not-start';

export interface RunnerStanding {
  readonly kind: RunnerStandingKind;
  readonly loopIndex: number;
}

export function isLoadingRunnerProfile(hasFailed: boolean, hasRunner: boolean): boolean {
  if (hasFailed) return false;
  return !hasRunner;
}

// @FollowsBlueprint utils-pure-module
export function formatCurrentRank(
  rank: number | 'ex-aequo' | undefined,
  exAequoLabel: string,
  emptyLabel: string,
): string {
  if (rank === undefined) return emptyLabel;
  if (rank === EX_AEQUO) return exAequoLabel;
  return `${rank}`;
}

// @FollowsBlueprint core-view-intent
export function selectRunnerStanding(status: RunnerStatusDto): RunnerStanding {
  if (status.kind === 'in-race') return { kind: 'in-race', loopIndex: status.lastLoop + 1 };
  if (status.kind === 'finisher') return { kind: 'finisher', loopIndex: status.lastLoop };
  const loopIndex = status.outAtLoop + 1;
  if (status.reason === 'did-not-start') return { kind: 'did-not-start', loopIndex };
  return { kind: 'did-not-finish', loopIndex };
}

export function isOutStanding(standing: RunnerStanding): boolean {
  return standing.kind === 'did-not-finish' || standing.kind === 'did-not-start';
}

export function selectProfileEditionSlug(
  routeEditionSlug: string,
  currentEditionSlug: string,
): string {
  return routeEditionSlug === '' ? currentEditionSlug : routeEditionSlug;
}

export function findRankedEntry<Entry extends { readonly runner: { readonly slug: string } }>(
  entries: readonly Entry[],
  runnerSlug: string,
): Entry | null {
  return entries.find((entry) => entry.runner.slug === runnerSlug) ?? null;
}

export function selectLiveEditionSlug(
  edition: { readonly slug: string; readonly status: string } | null | undefined,
): string {
  if (edition === null || edition === undefined) return '';
  return edition.status === 'live' ? edition.slug : '';
}

export function selectFinalStanding(status: RunnerStatusDto): RunnerStanding {
  if (status.kind === 'in-race') return { kind: 'in-race', loopIndex: status.lastLoop };
  return selectRunnerStanding(status);
}

export function selectStanding(status: RunnerStatusDto, isRaceOver: boolean): RunnerStanding {
  return isRaceOver ? selectFinalStanding(status) : selectRunnerStanding(status);
}

export function hasRaceEnded(
  edition: { readonly status: string } | null | undefined,
  hasStandingsEnded: boolean,
): boolean {
  return hasStandingsEnded || edition?.status === 'finished';
}

export function isShowingLivePosition(
  standing: RunnerStanding,
  liveEditionSlug: string,
  isRaceOver: boolean,
): boolean {
  return standing.kind === 'in-race' && liveEditionSlug !== '' && !isRaceOver;
}
