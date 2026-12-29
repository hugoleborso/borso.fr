import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Card, CardBody } from '../components/atoms/Card';
import { WhenRead } from '../components/molecules/WhenRead';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { StandingBadge } from '../components/atoms/StandingBadge';
import { FollowFailure } from '../components/organisms/FollowFailure';
import { useFollowStars } from '../components/organisms/follow-stars.hook';
import { countValidPunches } from '../components/organisms/runner-loop-history.core';
import { RunnerProfileHeader } from '../components/organisms/RunnerProfileHeader';
import { RunnerSplitsPanel } from '../components/organisms/RunnerSplitsPanel';
import { RunnerStandingPanel } from '../components/organisms/RunnerStandingPanel';
import { isNotFoundError } from '../lib/api-error.utils';
import { listPresent } from '../lib/optional.utils';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition, useEdition } from '../lib/queries/editions';
import { useFollowedRunners } from '../lib/queries/follows.queries';
import { useEditionPassages } from '../lib/queries/passages.queries';
import { useRunnerPunches } from '../lib/queries/punches';
import { useRunner } from '../lib/queries/runners';
import { useStandings } from '../lib/queries/standings';
import type { StationDto, StationPassageDto } from '../lib/race.types';
import {
  findRankedEntry,
  formatCurrentRank,
  isLoadingRunnerProfile,
  hasRaceEnded,
  selectLiveEditionSlug,
  selectProfileEditionSlug,
  selectStanding,
} from './runner-profile.core';

const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly StationPassageDto[] = [];
const EMPTY_FOLLOWED: readonly string[] = [];

interface RunnerProfilePageProps {
  readonly editionSlug: string;
  readonly runnerSlug: string;
}

// @FollowsBlueprint route-detail-page
export function RunnerProfilePage({ editionSlug, runnerSlug }: RunnerProfilePageProps) {
  const { t } = useTranslation();
  const currentEdition = useCurrentEdition();
  const profileSlug = selectProfileEditionSlug(
    editionSlug,
    currentEdition.data?.edition?.slug ?? '',
  );
  const edition = useEdition(profileSlug);
  const runner = useRunner(profileSlug, runnerSlug);
  const standings = useStandings(profileSlug);
  const punches = useRunnerPunches(profileSlug, runnerSlug);
  const liveSlug = selectLiveEditionSlug(edition.data?.edition);
  const settings = usePublicRegistrationSettings(liveSlug);
  const passages = useEditionPassages(liveSlug);
  const followed = useFollowedRunners(liveSlug);
  const followStars = useFollowStars(liveSlug);
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);

  const entry = findRankedEntry(
    // eslint-disable-next-line borso/no-default-on-unread-data -- a runner without a standing gets « — » and no badge
    [...(standings.data?.standings.ranked ?? []), ...(standings.data?.standings.relayRanked ?? [])],
    runnerSlug,
  );
  const isRaceOver = hasRaceEnded(
    edition.data?.edition,
    standings.data?.standings.raceEnded === true,
  );
  const isMissing = isNotFoundError(runner.error);
  const punchRows = punches.data?.punches ?? [];
  // eslint-disable-next-line borso/no-default-on-unread-data -- an unread star offers to follow, and following twice is following once
  const isFollowing = new Set(followed.data?.runnerSlugs ?? EMPTY_FOLLOWED).has(runnerSlug);

  return (
    <>
      <Show when={isMissing}>
        <Screen width="cards">
          <Card>
            <CardBody className="font-mono text-[12px] text-danger">
              {t('runner-profile.not-found')}
            </CardBody>
          </Card>
        </Screen>
      </Show>
      <Show when={isLoadingRunnerProfile(isMissing, runner.data !== undefined)}>
        <Screen width="cards">
          <Card>
            <CardBody className="text-ink-3">{t('common.loading')}</CardBody>
          </Card>
        </Screen>
      </Show>
      {listPresent(runner.data?.runner).map((profile) => {
        const rank = formatCurrentRank(entry?.rank, t('common.ex-aequo'), t('common.empty-value'));
        return (
          <Screen width="cards" key={profile.slug}>
            <RunnerProfileHeader
              displayName={profile.displayName}
              editionName={edition.data?.edition.displayName ?? null}
              bib={profile.bib}
              rank={rank}
              validatedCount={punches.data === undefined ? null : countValidPunches(punchRows)}
              badge={listPresent(entry).map((ranked) => (
                <StandingBadge key="badge" standing={selectStanding(ranked.status, isRaceOver)} />
              ))}
              isFollowable={liveSlug !== ''}
              isFollowing={isFollowing}
              isFollowPending={followStars.runnersBeingSaved.has(runnerSlug)}
              onToggleFollow={() => {
                followStars.toggle(runnerSlug, isFollowing);
              }}
            />
            <Show when={followStars.runnersNotSaved.length > 0}>
              <FollowFailure names={[profile.displayName]} />
            </Show>
            {listPresent(entry).map((ranked) => (
              <RunnerStandingPanel
                key="standing"
                entry={ranked}
                rank={rank}
                liveEditionSlug={liveSlug}
                isRaceOver={isRaceOver}
                edition={edition.data?.edition ?? null}
                stations={settings.data?.registration.stations ?? EMPTY_STATIONS}
                passages={passages.data?.passages ?? EMPTY_PASSAGES}
                loopFinishes={punchRows.filter((punch) => punch.voidedAt === null)}
                nowMs={nowMs}
                isPositionRead={
                  passages.data !== undefined &&
                  settings.data !== undefined &&
                  punches.data !== undefined
                }
              />
            ))}
            <WhenRead isRead={edition.data !== undefined && punches.data !== undefined}>
              {listPresent(edition.data?.edition).map((timedEdition) => (
                <RunnerSplitsPanel key="splits" timing={timedEdition} finishedLoops={punchRows} />
              ))}
            </WhenRead>
          </Screen>
        );
      })}
    </>
  );
}
