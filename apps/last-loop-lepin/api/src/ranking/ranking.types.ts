import type { Runner } from '../runner/runner.types';

export type RunnerStatus =
  | { readonly kind: 'in-race'; readonly lastLoop: number }
  | { readonly kind: 'finisher'; readonly lastLoop: number }
  | { readonly kind: 'dnf'; readonly outAtLoop: number; readonly reason: OutReason };

export type OutReason = 'late' | 'manual' | 'did-not-start';

export interface RankedRunner {
  readonly runner: Runner;
  readonly rank: number | 'ex-aequo';
  readonly status: RunnerStatus;
  readonly lastLoopDurationMs: number | null;
  readonly lastFinishedAt: Date | null;
}

export interface RankedRelayTeam extends RankedRunner {
  readonly currentRunnerName: string | null;
}

export interface RelayFacts {
  readonly relayRunnerSlugs: ReadonlySet<string>;
  readonly memberNamesByAccountId: ReadonlyMap<string, string>;
}

export interface Standings {
  readonly editionSlug: string;
  readonly computedAt: Date;
  readonly raceEnded: boolean;
  readonly ranked: readonly RankedRunner[];
  readonly relayRanked: readonly RankedRelayTeam[];
  readonly fastestLap: readonly {
    readonly runnerSlug: string;
    readonly durationMs: number;
  }[];
}
