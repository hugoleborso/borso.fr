import { buildBibText } from '@domain/bib-label.core';
import type { RankedRunnerDto } from '../../lib/race.types';

export type RunnerListFilter = 'all' | 'followed' | 'out';

export type RaceKind = 'solo' | 'relay';

const FILTERS_WITH_FOLLOW: readonly RunnerListFilter[] = ['all', 'followed', 'out'];
const FILTERS_WITHOUT_FOLLOW: readonly RunnerListFilter[] = ['all', 'out'];

export function listRunnerListFilters(canFollow: boolean): readonly RunnerListFilter[] {
  return canFollow ? FILTERS_WITH_FOLLOW : FILTERS_WITHOUT_FOLLOW;
}

export interface RunnerListQuery {
  readonly filter: RunnerListFilter;
  readonly search: string;
  readonly followedSlugs: ReadonlySet<string>;
}

export interface RunnerListCounts {
  readonly inRace: number;
  readonly out: number;
}

const DIACRITIC_MARKS = /\p{Diacritic}/gu;
const DECOMPOSED_FORM = 'NFD';

function normalise(text: string): string {
  // Stryker disable next-line MethodExpression: equivalent mutant, the search and the name fold through this one function, so upper case matches exactly like lower case.
  return text.normalize(DECOMPOSED_FORM).replace(DIACRITIC_MARKS, '').toLowerCase().trim();
}

const BIB_MARK = /^#/;

function isMatchingBib(bib: number | null, wanted: string): boolean {
  if (bib === null) return false;
  return normalise(buildBibText(bib)) === wanted.replace(BIB_MARK, '');
}

function isMatchingSearch(entry: RankedRunnerDto, search: string): boolean {
  const wanted = normalise(search);
  if (normalise(entry.runner.displayName).includes(wanted)) return true;
  return isMatchingBib(entry.runner.bib, wanted);
}

function isOut(entry: RankedRunnerDto): boolean {
  return entry.status.kind === 'dnf';
}

// @FollowsBlueprint core-view-projection
export function filterRunnerList<Entry extends RankedRunnerDto>(
  ranked: readonly Entry[],
  query: RunnerListQuery,
): readonly Entry[] {
  const searched = ranked.filter((entry) => isMatchingSearch(entry, query.search));
  const isFollowed = (entry: Entry) => query.followedSlugs.has(entry.runner.slug);
  if (query.filter === 'out') return searched.filter(isOut);
  if (query.filter === 'followed') return searched.filter(isFollowed);
  const inRace = searched.filter((entry) => !isOut(entry));
  return [...inRace.filter(isFollowed), ...inRace.filter((entry) => !isFollowed(entry))];
}

export function countRunnerList(ranked: readonly RankedRunnerDto[]): RunnerListCounts {
  const out = ranked.filter(isOut).length;
  return { inRace: ranked.length - out, out };
}

// @FollowsBlueprint core-view-intent
export function selectRaceKind(requested: RaceKind, relayCount: number): RaceKind {
  if (relayCount === 0) return 'solo';
  return requested;
}
