// @FollowsBlueprint service-facade-reexport
export { EditionNotFoundError } from '../edition/edition.service';

import { collectAccountsById } from '../auth/auth.service';
import { getEdition } from '../edition/edition.service';
import { listEditionPunches, listManualDidNotFinishes } from '../punch/punch.service';
import type { RunnerDto } from '../runner/runner.dto.utils';
import { toRunnerDto } from '../runner/runner.dto.utils';
import { readPhotosCdnHost } from '../runner/runner.environment';
import { listMembersOfRelayTeams } from '../registration/team.service';
import { listRunnerParticipations, listRunners } from '../runner/runner.service';
import { type LiveEvents, buildLiveEvents, summariseArchivedEdition } from './archive.core';
import { renderLapsCsv } from './laps-csv.core';
import { computeStandings } from '@domain/standings.core';
import { formatStandingsAsCsv, mostRecentCorrectionAt } from './ranking.core';
import type { RankedRelayTeam, RankedRunner, RelayFacts, Standings } from './ranking.types';
import { addWideEventFields } from '../helpers/observability/wide-event.adapter';

export type RankedRunnerWithDto = Omit<RankedRunner, 'runner'> & { readonly runner: RunnerDto };

export type RankedRelayTeamWithDto = Omit<RankedRelayTeam, 'runner'> & {
  readonly runner: RunnerDto;
};

export interface SpectatorStandings {
  readonly standings: Omit<Standings, 'ranked' | 'relayRanked'> & {
    readonly ranked: readonly RankedRunnerWithDto[];
    readonly relayRanked: readonly RankedRelayTeamWithDto[];
  };
  readonly mostRecentCorrectionAt: string | null;
}

async function readRelayFacts(editionSlug: string): Promise<RelayFacts> {
  const relayParticipations = (await listRunnerParticipations(editionSlug)).filter(
    (participation) => participation.kind === 'relay',
  );
  const teamIds = relayParticipations.flatMap((participation) =>
    participation.teamId === null ? [] : [participation.teamId],
  );
  const members = await listMembersOfRelayTeams(teamIds);
  const accounts = await collectAccountsById(members.map((member) => member.accountId));
  return {
    relayRunnerSlugs: new Set(relayParticipations.map((participation) => participation.slug)),
    memberNamesByAccountId: new Map(
      [...accounts.values()].map((account) => [account.id, account.displayName]),
    ),
  };
}

/**
 * @Blueprint service-read-model
 * @BlueprintName Service Read Model
 * @BlueprintUsage Use for a query that assembles a view from several tables. Read everything, then let one pure function decide the shape.
 * @BlueprintDescription Fetches the edition first because the rest depends on it, then reads runners, punches and did-not-finish rows in a single `Promise.all`, and hands all four plus `now` to `computeStandings`. Nothing is written and no ordering or ranking rule lives here, so the whole projection stays testable without a database.
 */
export async function computeStandingsForEdition(
  editionSlug: string,
  now: Date,
): Promise<Standings> {
  const edition = await getEdition(editionSlug);
  const [runners, punches, manualDidNotFinishes, relays] = await Promise.all([
    listRunners(editionSlug),
    listEditionPunches(editionSlug),
    listManualDidNotFinishes(editionSlug),
    readRelayFacts(editionSlug),
  ]);
  addWideEventFields({
    'ranking.runners': runners.length,
    'ranking.punches': punches.length,
    'ranking.did_not_finishes': manualDidNotFinishes.length,
    'ranking.relay_teams': relays.relayRunnerSlugs.size,
  });
  return computeStandings(edition, runners, punches, manualDidNotFinishes, now, relays);
}

// @FollowsBlueprint service-dto-mapping
export async function getSpectatorStandings(
  editionSlug: string,
  now: Date,
): Promise<SpectatorStandings> {
  const [standings, punches] = await Promise.all([
    computeStandingsForEdition(editionSlug, now),
    listEditionPunches(editionSlug),
  ]);
  const cdnHost = readPhotosCdnHost();
  const rankedWithDto: readonly RankedRunnerWithDto[] = standings.ranked.map((entry) => ({
    ...entry,
    runner: toRunnerDto(entry.runner, cdnHost),
  }));
  const relayRankedWithDto: readonly RankedRelayTeamWithDto[] = standings.relayRanked.map(
    (entry) => ({ ...entry, runner: toRunnerDto(entry.runner, cdnHost) }),
  );
  const correctionAt = mostRecentCorrectionAt(punches);
  return {
    standings: { ...standings, ranked: rankedWithDto, relayRanked: relayRankedWithDto },
    mostRecentCorrectionAt: correctionAt?.toISOString() ?? null,
  };
}

export interface ArchivedEditionPodium {
  readonly podium: readonly RankedRunnerWithDto[];
  readonly loopCount: number;
  readonly starterCount: number;
  readonly standingCount: number;
}

// @FollowsBlueprint service-dto-mapping
export async function getArchivedEditionPodium(
  editionSlug: string,
  now: Date,
): Promise<ArchivedEditionPodium> {
  const summary = summariseArchivedEdition(await computeStandingsForEdition(editionSlug, now));
  const cdnHost = readPhotosCdnHost();
  return {
    ...summary,
    podium: summary.podium.map((entry) => ({
      ...entry,
      runner: toRunnerDto(entry.runner, cdnHost),
    })),
  };
}

// @FollowsBlueprint service-read-model
export async function getLiveEvents(editionSlug: string): Promise<LiveEvents> {
  await getEdition(editionSlug);
  const [punches, manualDidNotFinishes] = await Promise.all([
    listEditionPunches(editionSlug),
    listManualDidNotFinishes(editionSlug),
  ]);
  return buildLiveEvents(punches, manualDidNotFinishes);
}

export async function getStandingsCsv(editionSlug: string, now: Date): Promise<string> {
  const standings = await computeStandingsForEdition(editionSlug, now);
  return formatStandingsAsCsv(standings);
}

// @FollowsBlueprint service-read-model
export async function getLapsCsv(editionSlug: string, now: Date): Promise<string> {
  const edition = await getEdition(editionSlug);
  const [standings, punches] = await Promise.all([
    computeStandingsForEdition(editionSlug, now),
    listEditionPunches(editionSlug),
  ]);
  return renderLapsCsv(edition, standings.ranked, punches);
}
