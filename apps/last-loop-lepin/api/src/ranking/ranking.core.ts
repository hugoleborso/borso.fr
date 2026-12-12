import { buildBibText } from '@domain/bib-label.core';
import { isRaceEndReached, loopIndexAt, totalHourlyTops } from '../edition/edition.core';
import type { RaceEdition } from '../edition/edition.types';
import { lastLoopDurationMs } from '../punch/punch.core';
import type { LoopPunch, ManualDidNotFinish } from '../punch/punch.types';
import type { Runner } from '../runner/runner.types';
import { fastestLap } from './fastest-lap.core';
import type {
  RankedRelayTeam,
  RankedRunner,
  RelayFacts,
  RunnerStatus,
  Standings,
} from './ranking.types';

const NO_RELAYS: RelayFacts = { relayRunnerSlugs: new Set(), memberNamesByAccountId: new Map() };
const FIRST_LOOP_INDEX = 1;

interface RunnerProgress {
  readonly runner: Runner;
  readonly lastValidLoop: number;
  readonly lastFinishedAt: Date | null;
  readonly status: RunnerStatus;
}

interface RunnerFacts {
  readonly runner: Runner;
  readonly lastValidLoop: number;
  readonly lastFinishedAt: Date | null;
  readonly hasPunched: boolean;
  readonly manualDidNotFinish: ManualDidNotFinish | undefined;
}

function factsFor(
  runner: Runner,
  validPunches: readonly LoopPunch[],
  manualDidNotFinish: ManualDidNotFinish | undefined,
): RunnerFacts {
  const sorted = validPunches
    .filter((punch) => punch.runnerSlug === runner.slug)
    .toSorted((left, right) => left.loopIndex - right.loopIndex);

  let lastValidLoop = 0;
  for (const punch of sorted) {
    if (punch.loopIndex === lastValidLoop + 1) {
      lastValidLoop = punch.loopIndex;
    }
  }

  const lastPunch = sorted[sorted.length - 1];
  return {
    runner,
    lastValidLoop,
    lastFinishedAt: lastPunch?.finishedAt ?? null,
    hasPunched: lastPunch !== undefined,
    manualDidNotFinish,
  };
}

function statusAt(facts: RunnerFacts, closedLoop: number): RunnerStatus {
  if (facts.manualDidNotFinish !== undefined) {
    return {
      kind: 'dnf',
      outAtLoop: facts.manualDidNotFinish.outAtLoop,
      reason: facts.manualDidNotFinish.reason,
    };
  }
  if (!facts.hasPunched && closedLoop >= FIRST_LOOP_INDEX) {
    return { kind: 'dnf', outAtLoop: 0, reason: 'did-not-start' };
  }
  if (facts.lastValidLoop < closedLoop) {
    return { kind: 'dnf', outAtLoop: facts.lastValidLoop, reason: 'late' };
  }
  return { kind: 'in-race', lastLoop: facts.lastValidLoop };
}

function progressesAt(
  field: readonly RunnerFacts[],
  closedLoop: number,
): readonly RunnerProgress[] {
  return field.map((facts) => ({
    runner: facts.runner,
    lastValidLoop: facts.lastValidLoop,
    lastFinishedAt: facts.lastFinishedAt,
    status: statusAt(facts, closedLoop),
  }));
}

function deepestLoopExpectedClosed(edition: RaceEdition, now: Date): number {
  const loopsTheEditionCanHold = totalHourlyTops(edition);
  const loopsClosedSoFar = Math.max(0, loopIndexAt(edition, now) - 1);
  return Math.min(loopsTheEditionCanHold, loopsClosedSoFar);
}

interface RankAccumulator {
  readonly ranked: readonly RankedRunner[];
  readonly previous: RunnerProgress | null;
  readonly currentRank: number;
}

function compareProgresses(left: RunnerProgress, right: RunnerProgress): number {
  const isLeftIsInRace = left.status.kind === 'in-race';
  const isRightIsInRace = right.status.kind === 'in-race';
  if (isLeftIsInRace !== isRightIsInRace) return isLeftIsInRace ? -1 : 1;
  if (left.lastValidLoop !== right.lastValidLoop) {
    return right.lastValidLoop - left.lastValidLoop;
  }
  const leftTime = left.lastFinishedAt?.getTime() ?? Number.POSITIVE_INFINITY;
  const rightTime = right.lastFinishedAt?.getTime() ?? Number.POSITIVE_INFINITY;
  return leftTime - rightTime;
}

function areTiedForRanking(left: RunnerProgress, right: RunnerProgress): boolean {
  if (left.status.kind !== right.status.kind) return false;
  if (left.lastValidLoop !== right.lastValidLoop) return false;
  const leftMs = left.lastFinishedAt?.getTime() ?? null;
  const rightMs = right.lastFinishedAt?.getTime() ?? null;
  return leftMs === rightMs;
}

function rankProgresses(
  edition: RaceEdition,
  progresses: readonly RunnerProgress[],
  validPunches: readonly LoopPunch[],
): readonly RankedRunner[] {
  const rankingPass = progresses.toSorted(compareProgresses).reduce<RankAccumulator>(
    (accumulator, progress) => {
      const isTied =
        accumulator.previous !== null && areTiedForRanking(accumulator.previous, progress);
      const assignedRank: number | 'ex-aequo' = isTied ? 'ex-aequo' : accumulator.currentRank + 1;
      const nextRank = isTied ? accumulator.currentRank : accumulator.currentRank + 1;

      const newEntry: RankedRunner = {
        runner: progress.runner,
        rank: assignedRank,
        status: progress.status,
        lastLoopDurationMs: lastLoopDurationMs(edition, progress.runner.slug, validPunches),
        lastFinishedAt: progress.lastFinishedAt,
      };

      const tiedEntryIndex = accumulator.ranked.length - 1;
      const updatedRanked = isTied
        ? accumulator.ranked.map((entry, index) =>
            index === tiedEntryIndex ? { ...entry, rank: 'ex-aequo' as const } : entry,
          )
        : accumulator.ranked;

      return {
        ranked: [...updatedRanked, newEntry],
        previous: progress,
        currentRank: nextRank,
      };
    },
    { ranked: [], previous: null, currentRank: 0 },
  );
  return rankingPass.ranked;
}

function selectCurrentRelayRunnerName(
  runnerSlug: string,
  validPunches: readonly LoopPunch[],
  memberNamesByAccountId: ReadonlyMap<string | null, string>,
): string | null {
  const latestRun = validPunches
    .filter((punch) => punch.runnerSlug === runnerSlug && punch.ranByAccountId !== null)
    .toSorted((left, right) => right.loopIndex - left.loopIndex)[0];
  return memberNamesByAccountId.get(latestRun?.ranByAccountId ?? null) ?? null;
}

function completedLoops(progress: RunnerProgress): number {
  return progress.status.kind === 'dnf' ? progress.status.outAtLoop : progress.status.lastLoop;
}

function isDecided(progresses: readonly RunnerProgress[]): boolean {
  const inRace = progresses.filter((entry) => entry.status.kind === 'in-race');
  const [survivor, ...others] = inRace;
  if (survivor === undefined) return true;
  if (others.length > 0) return false;
  const rivals = progresses.filter((entry) => entry !== survivor);
  if (rivals.length === 0) return false;
  return rivals.every((rival) => completedLoops(rival) < completedLoops(survivor));
}

interface SettledField {
  readonly progresses: readonly RunnerProgress[];
  readonly isDecided: boolean;
}

function settleField(field: readonly RunnerFacts[], expectedClosedLoop: number): SettledField {
  const closedLoops = Array.from({ length: expectedClosedLoop + 1 }, (_, closedLoop) => closedLoop);
  const decidedAt = closedLoops.find((closedLoop) => isDecided(progressesAt(field, closedLoop)));
  if (decidedAt === undefined) {
    return { progresses: progressesAt(field, expectedClosedLoop), isDecided: false };
  }
  return { progresses: progressesAt(field, decidedAt), isDecided: true };
}

function markFinisher<Entry extends RankedRunner>(entry: Entry): Entry {
  if (entry.status.kind !== 'in-race') return entry;
  return { ...entry, status: { kind: 'finisher', lastLoop: entry.status.lastLoop } };
}

// @FollowsBlueprint core-projection
export function computeStandings(
  edition: RaceEdition,
  runners: readonly Runner[],
  punches: readonly LoopPunch[],
  manualDidNotFinishes: readonly ManualDidNotFinish[],
  now: Date,
  relays: RelayFacts = NO_RELAYS,
): Standings {
  const manualDidNotFinishesBySlug = new Map<string, ManualDidNotFinish>();
  for (const didNotFinish of manualDidNotFinishes)
    manualDidNotFinishesBySlug.set(didNotFinish.runnerSlug, didNotFinish);

  const validPunches = punches.filter((punch) => punch.voidedAt === null);
  const expectedClosedLoop = deepestLoopExpectedClosed(edition, now);

  const everyFacts = runners.map((runner) =>
    factsFor(runner, validPunches, manualDidNotFinishesBySlug.get(runner.slug)),
  );
  const isRelay = (facts: RunnerFacts) => relays.relayRunnerSlugs.has(facts.runner.slug);
  const solo = settleField(
    everyFacts.filter((facts) => !isRelay(facts)),
    expectedClosedLoop,
  );
  const relay = settleField(everyFacts.filter(isRelay), expectedClosedLoop);
  const soloPunches = validPunches.filter(
    (punch) => !relays.relayRunnerSlugs.has(punch.runnerSlug),
  );

  const relayRanked: readonly RankedRelayTeam[] = rankProgresses(
    edition,
    relay.progresses,
    validPunches,
  ).map((entry) => ({
    ...entry,
    currentRunnerName: selectCurrentRelayRunnerName(
      entry.runner.slug,
      validPunches,
      relays.memberNamesByAccountId,
    ),
  }));

  const raceEnded = isRaceEndReached(edition, now) || (solo.isDecided && relay.isDecided);
  const isFieldOver = raceEnded || edition.status === 'finished';
  const ranked = rankProgresses(edition, solo.progresses, validPunches);

  return {
    editionSlug: edition.slug,
    computedAt: now,
    raceEnded,
    ranked: isFieldOver ? ranked.map(markFinisher) : ranked,
    relayRanked: isFieldOver ? relayRanked.map(markFinisher) : relayRanked,
    fastestLap: fastestLap(edition, soloPunches),
  };
}

export function mostRecentCorrectionAt(punches: readonly LoopPunch[]): Date | null {
  const amendmentsMs = punches
    .flatMap((punch) => [punch.correctedAt, punch.voidedAt])
    .filter((instant): instant is Date => instant !== null)
    .map((instant) => instant.getTime());
  const latestMs = amendmentsMs.reduce(
    (latest, current) => Math.max(latest, current),
    Number.NEGATIVE_INFINITY,
  );
  return Number.isFinite(latestMs) ? new Date(latestMs) : null;
}

const CSV_HEADER =
  'rank,bib,runner_slug,display_name,status,out_at_loop,last_loop,last_finished_at';

function csvQuote(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

function formatStandingsRow(entry: Standings['ranked'][number]): string {
  const status = entry.status.kind;
  const outAtLoop = entry.status.kind === 'dnf' ? `${entry.status.outAtLoop}` : '';
  const lastLoop = entry.status.kind === 'dnf' ? '' : `${entry.status.lastLoop}`;
  const finishedIso = entry.lastFinishedAt?.toISOString() ?? '';
  return [
    `${entry.rank}`,
    entry.runner.bib === null ? '' : buildBibText(entry.runner.bib),
    entry.runner.slug,
    csvQuote(entry.runner.displayName),
    status,
    outAtLoop,
    lastLoop,
    finishedIso,
  ].join(',');
}

// @FollowsBlueprint core-serializer
export function formatStandingsAsCsv(standings: Standings): string {
  const lines = [...standings.ranked, ...standings.relayRanked].map(formatStandingsRow);
  return `${CSV_HEADER}\n${lines.join('\n')}\n`;
}
