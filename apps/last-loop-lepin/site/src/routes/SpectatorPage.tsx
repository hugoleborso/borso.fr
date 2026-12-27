import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Button } from '../components/atoms/Button';
import { RaceReadState } from '../components/molecules/RaceReadState';
import { WhenRead } from '../components/molecules/WhenRead';
import { Screen } from '../components/atoms/Screen';
import { Show } from '../components/atoms/Show';
import { CorrectionBanner } from '../components/molecules/CorrectionBanner';
import { CourseSummary } from '../components/molecules/CourseSummary';
import { CourseCard } from '../components/organisms/CourseCard';
import {
  collectObservedFractions,
  projectLoopProgressBySlug,
} from '../components/organisms/course-map-markers.core';
import { EditionAnnouncement } from '../components/organisms/EditionAnnouncement';
import { FollowedRunnersStrip } from '../components/organisms/FollowedRunnersStrip';
import { FollowSheet } from '../components/organisms/FollowSheet';
import type { LiveAction } from '../components/organisms/live-failure.core';
import { buildLiveFeed } from '../components/organisms/live-feed.core';
import { LiveFailure } from '../components/organisms/LiveFailure';
import { LiveTabs } from '../components/organisms/LiveTabs';
import { LiveTicker } from '../components/organisms/LiveTicker';
import { RaceFeedPanel } from '../components/organisms/RaceFeedPanel';
import { RaceOverBanner } from '../components/organisms/RaceOverBanner';
import {
  buildRunnerFocus,
  listFollowedRunners,
  selectFocusedRunner,
  selectRunnerToPunch,
} from '../components/organisms/runner-focus.core';
import { RunnerFocusCard } from '../components/organisms/RunnerFocusCard';
import { RunnerList } from '../components/organisms/RunnerList';
import { currentLoopIndex } from '../components/organisms/runner-splits.core';
import { SelfPunchModal } from '../components/organisms/SelfPunchModal';
import {
  isRaceOver,
  isShowingAnnouncement,
  projectNextLoopBoundaryMs,
  readCorrectionInstant,
  selectRaceClockMs,
  selectRacingEdition,
} from '../components/organisms/spectator.core';
import { selectPunchLoopIndex } from '@domain/punch-loop.core';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { useSelfPunch } from '../lib/queries/punches';
import { useApplyPushBell } from '../lib/queries/push.queries';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition } from '../lib/queries/editions';
import { useFollowedRunners, useToggleFollow } from '../lib/queries/follows.queries';
import { useMyRegistration } from '../lib/queries/registration.queries';
import { useEditionPassages } from '../lib/queries/passages.queries';
import { useLiveEvents, useStandings } from '../lib/queries/standings';
import type {
  LiveEventsDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../lib/race.types';
import { countStandingRunners } from '../lib/runner-status.utils';

const EMPTY_STANDINGS: readonly never[] = [];
const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly StationPassageDto[] = [];
const EMPTY_FOLLOWED: readonly string[] = [];
const EMPTY_EVENTS: LiveEventsDto = { loopFinishes: [], runnersOut: [] };

// @FollowsBlueprint route-list-page
export function SpectatorPage() {
  const { t } = useTranslation();
  const currentEdition = useCurrentEdition();
  const edition = currentEdition.data?.edition ?? null;
  const editionSlug = edition?.slug ?? '';
  const standings = useStandings(editionSlug);
  const registrationSettings = usePublicRegistrationSettings(editionSlug);
  const racingSlug = selectRacingEdition(edition)?.slug ?? '';
  const passages = useEditionPassages(racingSlug);
  const events = useLiveEvents(racingSlug);
  const followed = useFollowedRunners(racingSlug);
  const toggleFollow = useToggleFollow(racingSlug);
  const [latestAction, setLatestAction] = useState<LiveAction>('follow');
  const sheetBell = useApplyPushBell();
  const punch = useSelfPunch();
  const liveAction = { latestAction, onAttempt: setLatestAction, sheetBell, punch };
  const account = useSignedInAccount().data?.account ?? null;
  const myRegistration = useMyRegistration(racingSlug, account !== null);
  const [chosenSlug, setChosenSlug] = useState<string | null>(null);
  const [punchingRunner, setPunchingRunner] = useState<RankedRunnerDto | null>(null);
  const [isFollowSheetOpen, setIsFollowSheetOpen] = useState(false);
  const isDialogOpen = isFollowSheetOpen || punchingRunner !== null;
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);

  const ranked = standings.data?.standings.ranked ?? EMPTY_STANDINGS;
  const relayRanked = standings.data?.standings.relayRanked ?? EMPTY_STANDINGS;
  const areRunnersRead = standings.data !== undefined;
  const isPositionRead = [events, passages, registrationSettings].every(
    ({ data }) => data !== undefined,
  );
  const everyEntry = [...ranked, ...relayRanked];
  const stations = registrationSettings.data?.registration.stations ?? EMPTY_STATIONS;
  const passageRows = passages.data?.passages ?? EMPTY_PASSAGES;
  // eslint-disable-next-line borso/no-default-on-unread-data -- an unread star offers to follow, and following twice is following once
  const followedSlugs = new Set(followed.data?.runnerSlugs ?? EMPTY_FOLLOWED);
  const isOrganiser = account?.isOrganiser ?? false;
  const ownRunnerSlug = myRegistration.data?.registration?.runnerSlug ?? null;
  const toggle = (runnerSlug: string, isFollowing: boolean) => {
    setLatestAction('follow');
    toggleFollow.mutate({ runnerSlug, isFollowing });
  };

  return (
    <>
      <RaceReadState
        isReading={currentEdition.isPending}
        hasFailed={currentEdition.isLoadingError}
      />
      <Show when={isShowingAnnouncement(currentEdition.data !== undefined, edition)}>
        <EditionAnnouncement
          edition={edition}
          settings={registrationSettings.data?.registration}
          stations={stations}
          nowMs={nowMs}
        />
      </Show>
      {listPresent(selectRacingEdition(edition)).map((raceEdition) => {
        const isOver = isRaceOver(raceEdition, standings.data?.standings.raceEnded === true);
        const raceClockMs = selectRaceClockMs(raceEdition, everyEntry, nowMs, isOver);
        const raceClock = new Date(raceClockMs);
        const observedFractions = collectObservedFractions(
          raceEdition,
          stations,
          passageRows,
          raceClockMs,
        );
        const progress = projectLoopProgressBySlug(
          raceEdition,
          everyEntry,
          raceClockMs,
          observedFractions,
        );
        const focusedRunner = selectFocusedRunner(
          everyEntry,
          followedSlugs,
          chosenSlug,
          ownRunnerSlug,
        );
        const punchableRunner = listPresent(
          selectRunnerToPunch(everyEntry, focusedRunner, { isOrganiser, ownKey: ownRunnerSlug }),
        ).filter(() => !isOver);
        const feed = buildLiveFeed({
          timing: raceEdition,
          nowMs: raceClockMs,
          ranked: everyEntry,
          events: events.data ?? EMPTY_EVENTS,
          passages: passageRows,
          stations,
          fastestLap: standings.data?.standings.fastestLap ?? EMPTY_STANDINGS,
        });
        return (
          <Screen width="full" key={raceEdition.slug}>
            <Show when={isOver}>
              <RaceOverBanner editionSlug={raceEdition.slug} />
            </Show>
            <CorrectionBanner
              correctedAt={readCorrectionInstant(standings.data?.mostRecentCorrectionAt ?? null)}
            />
            <LiveTicker
              size="tall"
              loopIndex={
                isOver && !areRunnersRead ? null : currentLoopIndex(raceEdition, raceClockMs)
              }
              msUntilTop={projectNextLoopBoundaryMs(raceEdition, raceClockMs) - raceClockMs}
              runnersInRace={areRunnersRead ? countStandingRunners(ranked) : null}
              isRaceOver={isOver}
            />
            <LiveFailure {...liveAction} follow={toggleFollow} isDialogOpen={isDialogOpen} />
            <LiveTabs
              panels={{
                map: (
                  <>
                    <CourseCard
                      edition={raceEdition}
                      ranked={everyEntry}
                      now={raceClock}
                      stations={stations}
                      observedFractions={observedFractions}
                      onPickRunner={setChosenSlug}
                      areRunnersRead={areRunnersRead}
                      footer={<CourseSummary edition={raceEdition} />}
                      runner={listPresent(focusedRunner).map((entry) => {
                        const isFollowing = followedSlugs.has(entry.runner.slug);
                        return (
                          <RunnerFocusCard
                            key={entry.runner.slug}
                            editionSlug={raceEdition.slug}
                            focus={buildRunnerFocus({
                              edition: raceEdition,
                              entry,
                              stations,
                              passages: passageRows,
                              loopFinishes: events.data?.loopFinishes ?? EMPTY_EVENTS.loopFinishes,
                              nowMs: raceClockMs,
                            })}
                            loopDistanceMetres={raceEdition.gpx.distanceMeters}
                            loopFraction={progress.get(entry.runner.slug) ?? null}
                            isRaceOver={isOver}
                            isPositionRead={isPositionRead}
                            follow={{
                              isFollowing,
                              isPending: toggleFollow.isPending,
                              onToggle: () => {
                                toggle(entry.runner.slug, isFollowing);
                              },
                            }}
                          />
                        );
                      })}
                    />
                    {punchableRunner.map((entry) => (
                      <Button
                        key="punch"
                        variant="primary"
                        onClick={() => {
                          setPunchingRunner(entry);
                        }}
                      >
                        {t('live.focus.punch')}
                      </Button>
                    ))}
                  </>
                ),
                list: (
                  <WhenRead isRead={areRunnersRead}>
                    <FollowedRunnersStrip
                      followed={listFollowedRunners(everyEntry, followedSlugs)}
                      focusedSlug={focusedRunner?.runner.slug ?? null}
                      onPick={setChosenSlug}
                      onOpenSheet={() => {
                        if (toggleFollow.isError) toggleFollow.reset();
                        setIsFollowSheetOpen(true);
                      }}
                    />
                    <RunnerList
                      isRaceOver={isOver}
                      editionSlug={raceEdition.slug}
                      ranked={ranked}
                      relayRanked={relayRanked}
                      progressBySlug={progress}
                      loopDistanceMetres={raceEdition.gpx.distanceMeters}
                      follow={{
                        followedSlugs,
                        isPending: toggleFollow.isPending,
                        onToggle: toggle,
                      }}
                    />
                  </WhenRead>
                ),
                feed: (
                  <RaceFeedPanel
                    entries={feed}
                    followedSlugs={followedSlugs}
                    isRead={areRunnersRead && isPositionRead}
                    {...liveAction}
                  />
                ),
              }}
            />
            <Show when={isFollowSheetOpen}>
              <FollowSheet
                isRaceOver={isOver}
                entries={everyEntry}
                progressBySlug={progress}
                loopDistanceMetres={raceEdition.gpx.distanceMeters}
                followedSlugs={followedSlugs}
                followStatus={toggleFollow.status}
                onToggleFollow={toggle}
                {...liveAction}
                onPick={(runnerSlug) => {
                  setChosenSlug(runnerSlug);
                  setIsFollowSheetOpen(false);
                }}
                onClose={() => {
                  setIsFollowSheetOpen(false);
                }}
              />
            </Show>
            {listPresent(punchingRunner).map((runner) => (
              <SelfPunchModal
                key={runner.runner.slug}
                runner={runner}
                editionSlug={raceEdition.slug}
                loopIndex={selectPunchLoopIndex(raceEdition, nowMs)}
                {...liveAction}
                onClose={() => {
                  setPunchingRunner(null);
                }}
              />
            ))}
          </Screen>
        );
      })}
    </>
  );
}
