import type {
  RankedRelayTeam as RankedRelayTeamOf,
  RankedRunner as RankedRunnerOf,
  Standings as StandingsOf,
} from '@domain/standings.types';
import type { Runner } from '../runner/runner.types';

export type { OutReason, RelayFacts, RunnerStatus } from '@domain/standings.types';

export type RankedRunner = RankedRunnerOf<Runner>;

export type RankedRelayTeam = RankedRelayTeamOf<Runner>;

export type Standings = StandingsOf<Runner>;
