import {
  type FocusItem,
  focusTitleSchema,
  isFocusOverloaded,
  MAXIMUM_FOCUS_ITEMS,
} from '@domain/focus.core';
import { foldForSearch } from '@domain/search.core';
import { addDaysToIsoDay } from '../../lib/calendar-day.utils';

export interface FocusCandidateShape {
  readonly title: string;
  readonly why: string | null;
  readonly horizon: string | null;
  readonly topic: string | null;
}

export interface FocusChoices {
  readonly picks: readonly string[];
  readonly released: readonly string[];
}

export interface FocusChoiceSources {
  readonly currentItems: readonly FocusItem[];
  readonly candidates: readonly FocusCandidateShape[];
  readonly ownItems: readonly FocusCandidateShape[];
}

export const NO_FOCUS_CHOICES: FocusChoices = { picks: [], released: [] };

export const FOCUS_PATH = '/focus';

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}/;
const DAYS_IN_A_WEEK = 7;
const MONDAY = 1;
const NOON_UTC = 'T12:00:00Z';

function foldTitle(title: string): string {
  return foldForSearch(title.trim());
}

function toCandidate(focusItem: FocusItem): FocusCandidateShape {
  return {
    title: focusItem.title,
    why: focusItem.why ?? null,
    horizon: focusItem.horizon ?? null,
    topic: focusItem.topic ?? null,
  };
}

// @FollowsBlueprint core-view-projection
export function buildChoiceList(sources: FocusChoiceSources): FocusCandidateShape[] {
  const listed = [
    ...sources.currentItems.map(toCandidate),
    ...sources.candidates,
    ...sources.ownItems,
  ];
  return listed.filter(
    (candidate, index) =>
      listed.findIndex((other) => foldTitle(other.title) === foldTitle(candidate.title)) === index,
  );
}

export function selectKeptCandidates(
  list: readonly FocusCandidateShape[],
  currentItems: readonly FocusItem[],
  choices: FocusChoices,
): FocusCandidateShape[] {
  const keptCurrentTitles = currentItems
    .map((focusItem) => foldTitle(focusItem.title))
    .filter((title) => !choices.released.includes(title));
  const keptTitles = new Set([...keptCurrentTitles, ...choices.picks]);
  return [...keptTitles]
    .flatMap((title) => list.filter((candidate) => foldTitle(candidate.title) === title))
    .slice(0, MAXIMUM_FOCUS_ITEMS);
}

export function toggleCandidate(
  choices: FocusChoices,
  kept: readonly FocusCandidateShape[],
  title: string,
): FocusChoices {
  const folded = foldTitle(title);
  const picks = choices.picks.filter((picked) => picked !== folded);
  if (kept.some((candidate) => foldTitle(candidate.title) === folded))
    return { picks, released: [...choices.released.filter((gone) => gone !== folded), folded] };
  if (kept.length >= MAXIMUM_FOCUS_ITEMS) return choices;
  return { picks: [...picks, folded], released: choices.released };
}

export function selectRank(kept: readonly FocusCandidateShape[], title: string): number | null {
  const folded = foldTitle(title);
  const position = kept.findIndex((candidate) => foldTitle(candidate.title) === folded);
  return position === -1 ? null : position + 1;
}

export interface FocusFormFacts {
  readonly list: readonly FocusCandidateShape[];
  readonly kept: readonly FocusCandidateShape[];
  readonly isReadMissing: boolean;
  readonly isCurrentFocusUnknown: boolean;
  readonly isSending: boolean;
}

export interface FocusFormView {
  readonly isOverloaded: boolean;
  readonly isEmptyNoteShown: boolean;
  readonly canValidate: boolean;
}

export function describeFocusForm(facts: FocusFormFacts): FocusFormView {
  const { list, kept, isReadMissing, isCurrentFocusUnknown, isSending } = facts;
  return {
    isOverloaded: isFocusOverloaded(kept.length),
    isEmptyNoteShown: list.length === 0 && !isReadMissing,
    canValidate: kept.length > 0 && !isCurrentFocusUnknown && !isSending,
  };
}

export function readOwnTitle(
  list: readonly FocusCandidateShape[],
  typedTitle: string,
): string | null {
  const title = focusTitleSchema.safeParse(typedTitle);
  if (!title.success) return null;
  const folded = foldTitle(title.data);
  return list.some((candidate) => foldTitle(candidate.title) === folded) ? null : title.data;
}

export function addOwnCandidate(
  ownItems: readonly FocusCandidateShape[],
  choices: FocusChoices,
  kept: readonly FocusCandidateShape[],
  title: string,
): { ownItems: FocusCandidateShape[]; choices: FocusChoices } {
  return {
    ownItems: [...ownItems, { title, why: null, horizon: null, topic: null }],
    choices: toggleCandidate(choices, kept, title),
  };
}

export function selectWeekStart(generatedAt: string | null): string | null {
  const day = ISO_DAY_PATTERN.exec(String(generatedAt))?.[0];
  if (day === undefined) return null;
  const weekday = new Date(`${day}${NOON_UTC}`).getUTCDay();
  return addDaysToIsoDay(day, (MONDAY - weekday + DAYS_IN_A_WEEK) % DAYS_IN_A_WEEK);
}

export function readHorizon(
  candidate: FocusCandidateShape,
  editedHorizons: ReadonlyMap<string, string>,
): string {
  return editedHorizons.get(foldTitle(candidate.title)) ?? candidate.horizon ?? '';
}

export function editHorizon(
  editedHorizons: ReadonlyMap<string, string>,
  candidate: FocusCandidateShape,
  horizon: string,
): Map<string, string> {
  return new Map([...editedHorizons, [foldTitle(candidate.title), horizon]]);
}

export function buildFocusItems(
  kept: readonly FocusCandidateShape[],
  editedHorizons: ReadonlyMap<string, string>,
): FocusItem[] {
  return kept.map((candidate) => {
    const horizon = readHorizon(candidate, editedHorizons);
    return {
      title: candidate.title,
      ...(candidate.why === null ? {} : { why: candidate.why }),
      ...(horizon === '' ? {} : { horizon }),
      ...(candidate.topic === null ? {} : { topic: candidate.topic }),
    };
  });
}

export interface FocusRead {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly errorUpdateCount: number;
}

export type FocusReadsPhase = 'first-load' | 'retrying' | 'failed' | 'loaded';

export function selectReadsPhase(reads: readonly FocusRead[]): FocusReadsPhase {
  if (reads.some((read) => read.isPending && read.errorUpdateCount === 0)) return 'first-load';
  if (reads.some((read) => read.isPending)) return 'retrying';
  return reads.some((read) => read.isError) ? 'failed' : 'loaded';
}
