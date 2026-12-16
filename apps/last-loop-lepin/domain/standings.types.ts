export type StandingsEditionStatus = 'setup' | 'live' | 'finished';

export interface RaceClockTiming {
  readonly startsAt: Date;
  readonly endsAt: Date;
  readonly intervalMinutes: number;
}

export interface StandingsEdition extends RaceClockTiming {
  readonly slug: string;
  readonly status: StandingsEditionStatus;
}

export interface StandingsPunch {
  readonly runnerSlug: string;
  readonly loopIndex: number;
  readonly finishedAt: Date;
  readonly voidedAt: Date | null;
  readonly ranByAccountId: string | null;
}

export interface StandingsWithdrawal {
  readonly runnerSlug: string;
  readonly outAtLoop: number;
  readonly reason: 'late' | 'manual';
}

export interface StandingsRunner {
  readonly slug: string;
}

export type OutReason = 'late' | 'manual' | 'did-not-start';

export type RunnerStatus =
  | { readonly kind: 'in-race'; readonly lastLoop: number }
  | { readonly kind: 'finisher'; readonly lastLoop: number }
  | { readonly kind: 'dnf'; readonly outAtLoop: number; readonly reason: OutReason };

export interface RankedRunner<Runner extends StandingsRunner> {
  readonly runner: Runner;
  readonly rank: number | 'ex-aequo';
  readonly status: RunnerStatus;
  readonly lastLoopDurationMs: number | null;
  readonly lastFinishedAt: Date | null;
}

export interface RankedRelayTeam<Runner extends StandingsRunner> extends RankedRunner<Runner> {
  readonly currentRunnerName: string | null;
}

export interface RelayFacts {
  readonly relayRunnerSlugs: ReadonlySet<string>;
  readonly memberNamesByAccountId: ReadonlyMap<string, string>;
}

export interface FastestLapEntry {
  readonly runnerSlug: string;
  readonly durationMs: number;
}

export interface Standings<Runner extends StandingsRunner> {
  readonly editionSlug: string;
  readonly computedAt: Date;
  readonly raceEnded: boolean;
  readonly ranked: readonly RankedRunner<Runner>[];
  readonly relayRanked: readonly RankedRelayTeam<Runner>[];
  readonly fastestLap: readonly FastestLapEntry[];
}
