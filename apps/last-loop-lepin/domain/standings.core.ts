import { fastestLap } from './fastest-lap.core';
import {
  isRaceEndReached,
  lastLoopDurationMs,
  loopIndexAt,
  totalHourlyTops,
} from './race-clock.core';
import type {
  RankedRelayTeam,
  RankedRunner,
  RelayFacts,
  RunnerStatus,
  Standings,
  StandingsEdition,
  StandingsPunch,
  StandingsRunner,
  StandingsWithdrawal,
} from './standings.types';

const NO_RELAYS: RelayFacts = { relayRunnerSlugs: new Set(), memberNamesByAccountId: new Map() };
const FIRST_LOOP_INDEX = 1;

interface RunnerProgress<Runner extends StandingsRunner> {
  readonly runner: Runner;
  readonly lastValidLoop: number;
  readonly lastFinishedAt: Date | null;
  readonly status: RunnerStatus;
}

interface RunnerFacts<Runner extends StandingsRunner> {
  readonly runner: Runner;
  readonly lastValidLoop: number;
  readonly lastFinishedAt: Date | null;
  readonly hasPunched: boolean;
  readonly manualDidNotFinish: StandingsWithdrawal | undefined;
}

function factsFor<Runner extends StandingsRunner>(
  runner: Runner,
  validPunches: readonly StandingsPunch[],
  manualDidNotFinish: StandingsWithdrawal | undefined,
): RunnerFacts<Runner> {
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

function statusAt<Runner extends StandingsRunner>(
  facts: RunnerFacts<Runner>,
  closedLoop: number,
): RunnerStatus {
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

function progressesAt<Runner extends StandingsRunner>(
  field: readonly RunnerFacts<Runner>[],
  closedLoop: number,
): readonly RunnerProgress<Runner>[] {
  return field.map((facts) => ({
    runner: facts.runner,
    lastValidLoop: facts.lastValidLoop,
    lastFinishedAt: facts.lastFinishedAt,
    status: statusAt(facts, closedLoop),
  }));
}

function deepestLoopExpectedClosed(edition: StandingsEdition, now: Date): number {
  const loopsTheEditionCanHold = totalHourlyTops(edition);
  const loopsClosedSoFar = Math.max(0, loopIndexAt(edition, now) - 1);
  return Math.min(loopsTheEditionCanHold, loopsClosedSoFar);
}

interface RankAccumulator<Runner extends StandingsRunner> {
  readonly ranked: readonly RankedRunner<Runner>[];
  readonly previous: RunnerProgress<Runner> | null;
  readonly currentRank: number;
}

function compareProgresses<Runner extends StandingsRunner>(
  left: RunnerProgress<Runner>,
  right: RunnerProgress<Runner>,
): number {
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

function areTiedForRanking<Runner extends StandingsRunner>(
  left: RunnerProgress<Runner>,
  right: RunnerProgress<Runner>,
): boolean {
  if (left.status.kind !== right.status.kind) return false;
  if (left.lastValidLoop !== right.lastValidLoop) return false;
  const leftMs = left.lastFinishedAt?.getTime() ?? null;
  const rightMs = right.lastFinishedAt?.getTime() ?? null;
  return leftMs === rightMs;
}

function rankProgresses<Runner extends StandingsRunner>(
  edition: StandingsEdition,
  progresses: readonly RunnerProgress<Runner>[],
  validPunches: readonly StandingsPunch[],
): readonly RankedRunner<Runner>[] {
  const rankingPass = progresses.toSorted(compareProgresses).reduce<RankAccumulator<Runner>>(
    (accumulator, progress) => {
      const isTied =
        accumulator.previous !== null && areTiedForRanking(accumulator.previous, progress);
      const assignedRank: number | 'ex-aequo' = isTied ? 'ex-aequo' : accumulator.currentRank + 1;
      const nextRank = isTied ? accumulator.currentRank : accumulator.currentRank + 1;

      const newEntry: RankedRunner<Runner> = {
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
  validPunches: readonly StandingsPunch[],
  memberNamesByAccountId: ReadonlyMap<string | null, string>,
): string | null {
  const latestRun = validPunches
    .filter((punch) => punch.runnerSlug === runnerSlug && punch.ranByAccountId !== null)
    .toSorted((left, right) => right.loopIndex - left.loopIndex)[0];
  return memberNamesByAccountId.get(latestRun?.ranByAccountId ?? null) ?? null;
}

function completedLoops<Runner extends StandingsRunner>(progress: RunnerProgress<Runner>): number {
  return progress.status.kind === 'dnf' ? progress.status.outAtLoop : progress.status.lastLoop;
}

function isDecided<Runner extends StandingsRunner>(
  progresses: readonly RunnerProgress<Runner>[],
): boolean {
  const inRace = progresses.filter((entry) => entry.status.kind === 'in-race');
  const [survivor, ...others] = inRace;
  if (survivor === undefined) return true;
  if (others.length > 0) return false;
  const rivals = progresses.filter((entry) => entry !== survivor);
  if (rivals.length === 0) return false;
  return rivals.every((rival) => completedLoops(rival) < completedLoops(survivor));
}

interface SettledField<Runner extends StandingsRunner> {
  readonly progresses: readonly RunnerProgress<Runner>[];
  readonly isDecided: boolean;
}

function settleField<Runner extends StandingsRunner>(
  field: readonly RunnerFacts<Runner>[],
  expectedClosedLoop: number,
): SettledField<Runner> {
  const closedLoops = Array.from({ length: expectedClosedLoop + 1 }, (_, closedLoop) => closedLoop);
  const decidedAt = closedLoops.find((closedLoop) => isDecided(progressesAt(field, closedLoop)));
  if (decidedAt === undefined) {
    return { progresses: progressesAt(field, expectedClosedLoop), isDecided: false };
  }
  return { progresses: progressesAt(field, decidedAt), isDecided: true };
}

function markFinisher<Entry extends RankedRunner<StandingsRunner>>(entry: Entry): Entry {
  if (entry.status.kind !== 'in-race') return entry;
  return { ...entry, status: { kind: 'finisher', lastLoop: entry.status.lastLoop } };
}

// @FollowsBlueprint core-projection
export function computeStandings<Runner extends StandingsRunner>(
  edition: StandingsEdition,
  runners: readonly Runner[],
  punches: readonly StandingsPunch[],
  manualDidNotFinishes: readonly StandingsWithdrawal[],
  now: Date,
  relays: RelayFacts = NO_RELAYS,
): Standings<Runner> {
  const manualDidNotFinishesBySlug = new Map<string, StandingsWithdrawal>();
  for (const didNotFinish of manualDidNotFinishes)
    manualDidNotFinishesBySlug.set(didNotFinish.runnerSlug, didNotFinish);

  const validPunches = punches.filter((punch) => punch.voidedAt === null);
  const expectedClosedLoop = deepestLoopExpectedClosed(edition, now);

  const everyFacts = runners.map((runner) =>
    factsFor(runner, validPunches, manualDidNotFinishesBySlug.get(runner.slug)),
  );
  const isRelay = (facts: RunnerFacts<Runner>) => relays.relayRunnerSlugs.has(facts.runner.slug);
  const solo = settleField(
    everyFacts.filter((facts) => !isRelay(facts)),
    expectedClosedLoop,
  );
  const relay = settleField(everyFacts.filter(isRelay), expectedClosedLoop);
  const soloPunches = validPunches.filter(
    (punch) => !relays.relayRunnerSlugs.has(punch.runnerSlug),
  );

  const relayRanked: readonly RankedRelayTeam<Runner>[] = rankProgresses(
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
