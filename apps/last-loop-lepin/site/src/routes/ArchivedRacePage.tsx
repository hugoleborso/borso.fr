import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { ButtonLink } from '../components/atoms/ButtonLink';
import { RaceReadState } from '../components/molecules/RaceReadState';
import { Screen } from '../components/atoms/Screen';
import { WhenRead } from '../components/molecules/WhenRead';
import { Show } from '../components/atoms/Show';
import { CourseSummary } from '../components/molecules/CourseSummary';
import { ArchiveBanner } from '../components/atoms/ArchiveBanner';
import { CourseCard } from '../components/organisms/CourseCard';
import {
  collectObservedFractions,
  projectLoopProgressBySlug,
} from '../components/organisms/course-map-markers.core';
import { buildLiveFeed } from '../components/organisms/live-feed.core';
import { LiveFeed } from '../components/organisms/LiveFeed';
import { LiveTabs } from '../components/organisms/LiveTabs';
import { LiveTicker } from '../components/organisms/LiveTicker';
import { ReplayBar } from '../components/organisms/ReplayBar';
import { buildRunnerFocus, selectFocusedRunner } from '../components/organisms/runner-focus.core';
import { RunnerFocusCard } from '../components/organisms/RunnerFocusCard';
import { RunnerList } from '../components/organisms/RunnerList';
import { currentLoopIndex } from '../components/organisms/runner-splits.core';
import { projectNextLoopBoundaryMs } from '../components/organisms/spectator.core';
import { formatRaceDate } from '../lib/formatters.utils';
import { isNotFoundError } from '../lib/api-error.utils';
import { listPresent } from '../lib/optional.utils';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useEdition } from '../lib/queries/editions';
import { useArchivedEditionPassages } from '../lib/queries/passages.queries';
import { useArchivedLiveEvents, useArchivedStandings } from '../lib/queries/standings';
import type { StationDto, StationPassageDto } from '../lib/race.types';
import { countStandingRunners } from '../lib/runner-status.utils';
import {
  readReplayFrameTime,
  readServerReplayFrameTime,
  subscribeNoReplayFrame,
  subscribeReplayFrame,
} from '../replay-frame.store';
import {
  describeReplayInstant,
  projectReplayMarks,
  type ReplayInput,
  selectEditionAt,
  selectEventsUpTo,
  selectPassagesUpTo,
  selectReplayBounds,
  selectStandingsAt,
} from './archived-race.core';
import {
  changePlaybackSpeed,
  isAtReplayEnd,
  isPlaybackRunning,
  openPlayback,
  type ReplayPlayback,
  readPlaybackInstant,
  seekPlayback,
  togglePlayback,
} from './replay-playback.core';

const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly StationPassageDto[] = [];
const NOBODY: ReadonlySet<string> = new Set();
const ARCHIVES_PATH = '/archives';

interface ArchivedRacePageProps {
  readonly editionSlug: string;
}

interface ArchivedRaceProps {
  readonly input: ReplayInput;
  readonly stations: readonly StationDto[];
  readonly passages: readonly StationPassageDto[];
  readonly isPositionRead: boolean;
}

function ArchivedRace({ input, stations, passages, isPositionRead }: ArchivedRaceProps) {
  const { t, i18n } = useTranslation();
  const bounds = selectReplayBounds(input);
  const [playback, setPlayback] = useState<ReplayPlayback>(() => openPlayback(bounds));
  const [chosenSlug, setChosenSlug] = useState<string | null>(null);
  const isRunning = isPlaybackRunning(playback, bounds, readReplayFrameTime());
  const frameMs = useSyncExternalStore(
    isRunning ? subscribeReplayFrame : subscribeNoReplayFrame,
    readReplayFrameTime,
    readServerReplayFrameTime,
  );
  const instantMs = readPlaybackInstant(playback, bounds, frameMs);
  const edition = selectEditionAt(input.edition, bounds, instantMs);
  const standings = selectStandingsAt(input, bounds, instantMs);
  const everyEntry = [...standings.ranked, ...standings.relayRanked];
  const marks = projectReplayMarks(input, bounds);
  const passagesSoFar = selectPassagesUpTo(passages, instantMs);
  const observedFractions = collectObservedFractions(edition, stations, passagesSoFar, instantMs);
  const progress = projectLoopProgressBySlug(edition, everyEntry, instantMs, observedFractions);
  const isAtEnd = isAtReplayEnd(instantMs, bounds);
  const eventsSoFar = selectEventsUpTo(input.events, instantMs);
  const focusedRunner = selectFocusedRunner(everyEntry, NOBODY, chosenSlug, null);
  const feed = buildLiveFeed({
    timing: edition,
    nowMs: instantMs,
    ranked: everyEntry,
    events: eventsSoFar,
    passages: passagesSoFar,
    stations,
    fastestLap: standings.fastestLap,
  });

  return (
    <div className="contents" data-hides-bottom-navigation>
      <Screen width="full">
        <ArchiveBanner
          backHref={ARCHIVES_PATH}
          backLabel={t('archived-race.back')}
          title={t(isAtEnd ? 'archived-race.banner-archive' : 'archived-race.banner-replay', {
            date: formatRaceDate(new Date(edition.startsAt), i18n.language),
          })}
        />
        <LiveTicker
          size="one-line-on-phone"
          loopIndex={currentLoopIndex(edition, instantMs)}
          msUntilTop={projectNextLoopBoundaryMs(edition, instantMs) - instantMs}
          runnersInRace={countStandingRunners(standings.ranked)}
          isRaceOver={isAtEnd}
        />
        <LiveTabs
          panels={{
            map: (
              <CourseCard
                edition={edition}
                ranked={everyEntry}
                now={new Date(instantMs)}
                stations={stations}
                observedFractions={observedFractions}
                onPickRunner={setChosenSlug}
                footer={<CourseSummary edition={edition} />}
                runner={listPresent(focusedRunner).map((entry) => (
                  <RunnerFocusCard
                    key={entry.runner.slug}
                    editionSlug={edition.slug}
                    focus={buildRunnerFocus({
                      edition,
                      entry,
                      stations,
                      passages: passagesSoFar,
                      loopFinishes: eventsSoFar.loopFinishes,
                      nowMs: instantMs,
                    })}
                    loopDistanceMetres={edition.gpx.distanceMeters}
                    loopFraction={progress.get(entry.runner.slug) ?? null}
                    isRaceOver={isAtEnd}
                    isPositionRead={isPositionRead}
                    follow={null}
                  />
                ))}
              />
            ),
            list: (
              <RunnerList
                isRaceOver={isAtEnd}
                editionSlug={edition.slug}
                ranked={standings.ranked}
                relayRanked={standings.relayRanked}
                progressBySlug={progress}
                loopDistanceMetres={edition.gpx.distanceMeters}
                follow={null}
              />
            ),
            feed: (
              <WhenRead isRead={isPositionRead}>
                <LiveFeed entries={feed} followedSlugs={null} />
              </WhenRead>
            ),
          }}
        />
      </Screen>
      <ReplayBar
        bounds={bounds}
        instantMs={instantMs}
        label={describeReplayInstant(input, bounds, marks, instantMs)}
        marks={marks}
        isRunning={isRunning}
        speed={playback.speed}
        onToggle={() => {
          setPlayback((current) => togglePlayback(current, bounds, Date.now()));
        }}
        onSeek={(seekedMs) => {
          setPlayback((current) => seekPlayback(current, bounds, seekedMs, Date.now()));
        }}
        onSpeed={(speed) => {
          setPlayback((current) => changePlaybackSpeed(current, bounds, speed, Date.now()));
        }}
      />
    </div>
  );
}

// @FollowsBlueprint route-list-page
export function ArchivedRacePage({ editionSlug }: ArchivedRacePageProps) {
  const { t } = useTranslation();
  const edition = useEdition(editionSlug);
  const finishedSlug = edition.data?.edition.status === 'finished' ? editionSlug : '';
  const standings = useArchivedStandings(finishedSlug);
  const events = useArchivedLiveEvents(finishedSlug);
  const passages = useArchivedEditionPassages(finishedSlug);
  const settings = usePublicRegistrationSettings(finishedSlug);
  const isOutsideArchives =
    isNotFoundError(edition.error) || (edition.data !== undefined && finishedSlug === '');
  const hasFailed =
    (edition.isLoadingError && !isOutsideArchives) ||
    standings.isLoadingError ||
    events.isLoadingError;
  const isReading =
    !isOutsideArchives &&
    !hasFailed &&
    [edition, standings, events].some(({ data }) => data === undefined);
  const finished = finishedSlug === '' ? null : (edition.data?.edition ?? null);
  const finalStandings = standings.data?.standings ?? null;

  return (
    <>
      <Show when={isOutsideArchives}>
        <div className="mx-auto flex w-full max-w-xl flex-col items-center gap-4 p-4 text-center sm:p-6">
          <p className="m-0 text-ink-3">{t('archived-race.not-archived')}</p>
          <ButtonLink href={ARCHIVES_PATH} variant="primary">
            {t('archived-race.back')}
          </ButtonLink>
        </div>
      </Show>
      <RaceReadState isReading={isReading} hasFailed={hasFailed} />
      {listPresent(finished).map((raceEdition) =>
        listPresent(finalStandings).map((final) =>
          listPresent(events.data ?? null).map((loadedEvents) => (
            <ArchivedRace
              key={raceEdition.slug}
              input={{ edition: raceEdition, finalStandings: final, events: loadedEvents }}
              stations={settings.data?.registration.stations ?? EMPTY_STATIONS}
              passages={passages.data?.passages ?? EMPTY_PASSAGES}
              isPositionRead={passages.data !== undefined && settings.data !== undefined}
            />
          )),
        ),
      )}
    </>
  );
}
