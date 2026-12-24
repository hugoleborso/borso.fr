import type { CompetitionPhase, ProofAccess } from '@domain/competition.types';
import { type CalendarDay, selectParisDay } from '@domain/paris-calendar.core';
import type { TaskChoice } from '../../lib/task-choice.core';

interface FeedSuccess {
  readonly id: string;
  readonly task: { readonly id: string };
  readonly declaredBy: { readonly memberId: string };
  readonly declaredAt: string;
  readonly proof: ProofAccess;
  readonly isRefused: boolean;
}

export interface FeedDay<TSuccess> {
  readonly day: CalendarDay;
  readonly successes: readonly TSuccess[];
}

// @FollowsBlueprint core-view-projection
export function groupByDay<TSuccess extends Pick<FeedSuccess, 'declaredAt'>>(
  successes: readonly TSuccess[],
): readonly FeedDay<TSuccess>[] {
  const successesByDay = new Map<CalendarDay, TSuccess[]>();
  for (const success of successes) {
    const day = selectParisDay(new Date(success.declaredAt));
    const declaredThatDay = successesByDay.get(day);
    if (declaredThatDay === undefined) successesByDay.set(day, [success]);
    else declaredThatDay.push(success);
  }
  return [...successesByDay].map(([day, declared]) => ({ day, successes: declared }));
}

const FEWEST_BESIDE_A_LEAD = 3;

export function selectLeadId(
  successes: readonly Pick<FeedSuccess, 'id' | 'proof' | 'isRefused'>[],
): string | null {
  if (successes.length < FEWEST_BESIDE_A_LEAD) return null;
  const lead = successes.find((success) => success.proof === 'visible' && !success.isRefused);
  return lead?.id ?? null;
}

interface FeedReader {
  readonly memberId: string;
  readonly isAdmin: boolean;
  readonly phase: CompetitionPhase;
  readonly choices: readonly TaskChoice[];
}

export interface SuccessActions {
  readonly canRefuse: boolean;
  readonly canDeclareAgain: boolean;
}

export function selectSuccessActions(success: FeedSuccess, reader: FeedReader): SuccessActions {
  const isOwn = success.declaredBy.memberId === reader.memberId;
  const isTaskOpen = reader.choices.some(
    (choice) => choice.id === success.task.id && !choice.isDone,
  );
  return {
    canRefuse: reader.isAdmin && !success.isRefused && reader.phase !== 'over',
    canDeclareAgain: isOwn && success.isRefused && reader.phase === 'running' && isTaskOpen,
  };
}

export function findOpenedSuccess<TSuccess extends FeedSuccess>(
  successes: readonly TSuccess[],
  successId: string | null,
  reader: FeedReader,
): TSuccess | null {
  const opened = successes.find((success) => success.id === successId);
  if (opened === undefined) return null;
  const hasSomethingToShow =
    opened.proof === 'visible' || selectSuccessActions(opened, reader).canRefuse;
  return hasSomethingToShow ? opened : null;
}

const EMPTY_LOOK_BY_PHASE = {
  before: { title: 'feed.empty-before', next: 'tasks' },
  running: { title: 'feed.empty-running', next: 'declare' },
  over: { title: 'feed.empty-over', next: null },
} as const satisfies Readonly<Record<CompetitionPhase, { title: string; next: string | null }>>;

export function selectEmptyLook(phase: CompetitionPhase) {
  return EMPTY_LOOK_BY_PHASE[phase];
}
