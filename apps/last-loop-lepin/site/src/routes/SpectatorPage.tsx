import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { ButtonLink } from '../components/atoms/ButtonLink';
import { Card, CardBody } from '../components/atoms/Card';
import { Show } from '../components/atoms/Show';
import { CorrectionBanner } from '../components/molecules/CorrectionBanner';
import { CourseMap } from '../components/organisms/CourseMap';
import { collectObservedFractions } from '../components/organisms/course-map-markers.core';
import { ElevationProfile } from '../components/organisms/ElevationProfile';
import { buildLiveFeed } from '../components/organisms/live-feed.core';
import { LiveFeed } from '../components/organisms/LiveFeed';
import { LiveTabs } from '../components/organisms/LiveTabs';
import { PushAlertToggle } from '../components/organisms/PushAlertToggle';
import {
  buildRunnerFocus,
  listFollowedRunners,
  selectFocusedRunner,
} from '../components/organisms/runner-focus.core';
import { RunnerFocusCard } from '../components/organisms/RunnerFocusCard';
import { RunnerList } from '../components/organisms/RunnerList';
import { currentLoopIndex } from '../components/organisms/runner-splits.core';
import { SelfPunchModal } from '../components/organisms/SelfPunchModal';
import { ShotgunCard } from '../components/organisms/ShotgunCard';
import {
  isRaceOver,
  isShowingAnnouncement,
  listFinishedEditions,
  projectNextLoopBoundaryMs,
  readCorrectionInstant,
  selectRacingEdition,
} from '../components/organisms/spectator.core';
import { UpcomingEditionCard } from '../components/organisms/UpcomingEditionCard';
import { apiUrl } from '../lib/api';
import { formatLoopDuration } from '../lib/formatters.utils';
import { listPresent } from '../lib/optional.utils';
import { useSignedInAccount } from '../lib/queries/auth';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition, useEditionList } from '../lib/queries/editions';
import { useFollowedRunners, useToggleFollow } from '../lib/queries/follows.queries';
import { useEditionPassages } from '../lib/queries/passages.queries';
import { useLiveEvents, useStandings } from '../lib/queries/standings';
import type {
  LiveEventsDto,
  RankedRelayTeamDto,
  RankedRunnerDto,
  StationDto,
  StationPassageDto,
} from '../lib/race.types';
import { countRunnersInRace } from '../lib/runner-status.utils';

const EMPTY_RANKED: readonly RankedRunnerDto[] = [];
const EMPTY_RELAY_RANKED: readonly RankedRelayTeamDto[] = [];
const EMPTY_FASTEST_LAP: readonly { readonly runnerSlug: string; readonly durationMs: number }[] =
  [];
const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly StationPassageDto[] = [];
const EMPTY_FOLLOWED: readonly string[] = [];
const EMPTY_EVENTS: LiveEventsDto = { loopFinishes: [], runnersOut: [] };

const TICKER_CELL_CLASS =
  'flex min-w-0 flex-col items-center gap-0.5 border-l-2 border-paper/30 first:border-l-0';
const TICKER_LABEL_CLASS =
  'font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-paper/70';
const TICKER_VALUE_CLASS = 'font-display text-[22px] font-black tabular-nums';

// @FollowsBlueprint route-list-page
export function SpectatorPage() {
  const { t, i18n } = useTranslation();
  const currentEdition = useCurrentEdition();
  const editionList = useEditionList();
  const edition = currentEdition.data?.edition ?? null;
  const editionSlug = edition?.slug ?? '';
  const standings = useStandings(editionSlug);
  const registrationSettings = usePublicRegistrationSettings(editionSlug);
  const racingSlug = selectRacingEdition(edition)?.slug ?? '';
  const passages = useEditionPassages(racingSlug);
  const events = useLiveEvents(racingSlug);
  const followed = useFollowedRunners(racingSlug);
  const toggleFollow = useToggleFollow(racingSlug);
  const signedIn = useSignedInAccount();
  const [chosenSlug, setChosenSlug] = useState<string | null>(null);
  const [punchingRunner, setPunchingRunner] = useState<RankedRunnerDto | null>(null);
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);
  const now = new Date(nowMs);

  const ranked = standings.data?.standings.ranked ?? EMPTY_RANKED;
  const relayRanked = standings.data?.standings.relayRanked ?? EMPTY_RELAY_RANKED;
  const everyEntry = [...ranked, ...relayRanked];
  const stations = registrationSettings.data?.registration.stations ?? EMPTY_STATIONS;
  const passageRows = passages.data?.passages ?? EMPTY_PASSAGES;
  const followedSlugs = new Set(followed.data?.runnerSlugs ?? EMPTY_FOLLOWED);
  const canPunch = signedIn.data?.account !== null && signedIn.data?.account !== undefined;
  const toggle = (runnerSlug: string, isFollowing: boolean) => {
    toggleFollow.mutate({ runnerSlug, isFollowing });
  };

  return (
    <>
      <Show when={currentEdition.isError}>
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <Card>
            <CardBody className="font-mono text-[12px] text-danger">
              {t('spectator.server-unreachable')}
            </CardBody>
          </Card>
        </div>
      </Show>
      <Show when={isShowingAnnouncement(currentEdition.isError, edition)}>
        {listPresent(registrationSettings.data?.registration).map((settings) => (
          <div key={settings.editionSlug} className="mx-auto w-full max-w-xl px-4 pt-6 sm:px-6">
            <ShotgunCard settings={settings} nowMs={nowMs} locale={i18n.language} hasAction />
          </div>
        ))}
        <UpcomingEditionCard
          upcoming={edition}
          archives={listFinishedEditions(editionList.data?.editions ?? [])}
          locale={i18n.language}
        />
      </Show>
      {listPresent(selectRacingEdition(edition)).map((raceEdition) => {
        const observedFractions = collectObservedFractions(
          raceEdition,
          stations,
          passageRows,
          nowMs,
        );
        const focusedRunner = selectFocusedRunner(everyEntry, followedSlugs, chosenSlug);
        const feed = buildLiveFeed({
          timing: raceEdition,
          nowMs,
          ranked: everyEntry,
          events: events.data ?? EMPTY_EVENTS,
          passages: passageRows,
          stations,
          fastestLap: standings.data?.standings.fastestLap ?? EMPTY_FASTEST_LAP,
        });
        return (
          <div className="flex flex-col gap-4 p-4 sm:p-6" key={raceEdition.slug}>
            <Show when={isRaceOver(raceEdition, standings.data?.standings.raceEnded === true)}>
              <div className="flex flex-wrap items-center justify-between gap-3 border-2 border-ink bg-card px-4 py-3 font-mono text-[12px]">
                <span>{t('spectator.race-over')}</span>
                <ButtonLink
                  size="small"
                  href={apiUrl(`/api/standings/${encodeURIComponent(raceEdition.slug)}/csv`)}
                >
                  {t('spectator.download-standings-csv')}
                </ButtonLink>
              </div>
            </Show>
            <CorrectionBanner
              correctedAt={readCorrectionInstant(standings.data?.mostRecentCorrectionAt ?? null)}
            />
            <dl
              aria-live="off"
              className="m-0 grid grid-cols-3 border-2 border-ink bg-forest px-2 py-3 text-paper"
            >
              <div className={TICKER_CELL_CLASS}>
                <dt className={TICKER_LABEL_CLASS}>{t('live.ticker.loop')}</dt>
                <dd className={TICKER_VALUE_CLASS}>{currentLoopIndex(raceEdition, nowMs)}</dd>
              </div>
              <div className={TICKER_CELL_CLASS}>
                <dt className={TICKER_LABEL_CLASS}>{t('live.ticker.top-in')}</dt>
                <dd className={TICKER_VALUE_CLASS} role="timer">
                  {formatLoopDuration(projectNextLoopBoundaryMs(raceEdition, nowMs) - nowMs)}
                </dd>
              </div>
              <div className={TICKER_CELL_CLASS}>
                <dt className={TICKER_LABEL_CLASS}>{t('live.ticker.in-race')}</dt>
                <dd className={TICKER_VALUE_CLASS}>{countRunnersInRace(ranked)}</dd>
              </div>
            </dl>
            <Show when={toggleFollow.isError}>
              <p role="alert" className="m-0 font-mono text-[12px] text-danger">
                {t('follow.failed')}
              </p>
            </Show>
            <LiveTabs
              panels={{
                map: (
                  <>
                    <section className="flex flex-col gap-2">
                      <h2 className="m-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3">
                        {t('live.followed')}
                      </h2>
                      <Show when={followedSlugs.size === 0}>
                        <p className="m-0 text-[14px] text-ink-3">{t('live.followed-empty')}</p>
                      </Show>
                      <ul className="m-0 flex list-none gap-2 overflow-x-auto p-0">
                        {listFollowedRunners(everyEntry, followedSlugs).map((entry) => (
                          <li key={entry.runner.slug} className="shrink-0">
                            <button
                              type="button"
                              aria-pressed={entry.runner.slug === focusedRunner?.runner.slug}
                              aria-label={t('live.followed-pick', {
                                name: entry.runner.displayName,
                              })}
                              className="min-h-11 border-2 border-ink bg-card px-3 font-semibold aria-pressed:bg-ink aria-pressed:text-paper"
                              onClick={() => {
                                setChosenSlug(entry.runner.slug);
                              }}
                            >
                              {entry.runner.displayName}
                            </button>
                          </li>
                        ))}
                      </ul>
                    </section>
                    <div className="border-2 border-ink bg-card">
                      <CourseMap
                        edition={raceEdition}
                        ranked={everyEntry}
                        now={now}
                        stations={stations}
                        observedFractions={observedFractions}
                      />
                    </div>
                    {listPresent(focusedRunner).map((entry) => {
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
                            nowMs,
                          })}
                          isFollowing={isFollowing}
                          isFollowPending={toggleFollow.isPending}
                          onToggleFollow={() => {
                            toggle(entry.runner.slug, isFollowing);
                          }}
                          canPunch={canPunch}
                          onPunch={() => {
                            setPunchingRunner(entry);
                          }}
                        />
                      );
                    })}
                    <div className="border-2 border-ink bg-card">
                      <ElevationProfile
                        edition={raceEdition}
                        ranked={everyEntry}
                        now={now}
                        observedFractions={observedFractions}
                      />
                    </div>
                  </>
                ),
                list: (
                  <RunnerList
                    editionSlug={raceEdition.slug}
                    ranked={ranked}
                    relayRanked={relayRanked}
                    followedSlugs={followedSlugs}
                    isFollowPending={toggleFollow.isPending}
                    onToggleFollow={toggle}
                  />
                ),
                feed: (
                  <>
                    <div className="border-2 border-ink bg-forest p-3 text-paper">
                      <PushAlertToggle scope="my-registration" />
                    </div>
                    <LiveFeed entries={feed} followedSlugs={followedSlugs} />
                  </>
                ),
              }}
            />
            {listPresent(punchingRunner).map((runner) => (
              <SelfPunchModal
                key={runner.runner.slug}
                runner={runner}
                editionSlug={raceEdition.slug}
                onClose={() => {
                  setPunchingRunner(null);
                }}
              />
            ))}
          </div>
        );
      })}
    </>
  );
}
