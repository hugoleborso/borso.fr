import clsx from 'clsx';
import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { getCurrentTime, readServerTime, subscribeClock } from '../clock-store';
import { Card, CardBody } from '../components/atoms/Card';
import { Show } from '../components/atoms/Show';
import { FollowStar } from '../components/organisms/FollowStar';
import { buildRunnerFocus } from '../components/organisms/runner-focus.core';
import { countValidPunches } from '../components/organisms/runner-loop-history.core';
import { summariseRunnerSplits } from '../components/organisms/runner-splits.core';
import { StationTimeline } from '../components/organisms/StationTimeline';
import {
  nameTimelineNode,
  selectLastSighting,
} from '../components/organisms/station-timeline.core';
import { formatHourMinute, formatLoopDuration } from '../lib/formatters.utils';
import { listPresent } from '../lib/optional.utils';
import { usePublicRegistrationSettings } from '../lib/queries/edition-settings.queries';
import { useCurrentEdition, useEdition } from '../lib/queries/editions';
import { useFollowedRunners, useToggleFollow } from '../lib/queries/follows.queries';
import { useEditionPassages } from '../lib/queries/passages.queries';
import { useRunnerPunches } from '../lib/queries/punches';
import { useRunner } from '../lib/queries/runners';
import { useStandings } from '../lib/queries/standings';
import type { StationDto, StationPassageDto } from '../lib/race.types';
import {
  findRankedEntry,
  formatCurrentRank,
  isLoadingRunnerProfile,
  isShowingLivePosition,
  selectLiveEditionSlug,
  selectProfileEditionSlug,
  selectRunnerStanding,
} from './runner-profile.core';

const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly StationPassageDto[] = [];
const EMPTY_FOLLOWED: readonly string[] = [];
const PERCENT = 100;

const STANDING_KEY_BY_KIND = {
  'in-race': 'runner-profile.standing.in-race',
  'did-not-finish': 'runner-profile.standing.did-not-finish',
  'did-not-start': 'runner-profile.standing.did-not-start',
} as const;

const OUT_TITLE_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-title.did-not-finish',
  'did-not-finish': 'runner-profile.out-title.did-not-finish',
  'did-not-start': 'runner-profile.out-title.did-not-start',
} as const;

const OUT_REASON_KEY_BY_KIND = {
  'in-race': 'runner-profile.out-reason.did-not-finish',
  'did-not-finish': 'runner-profile.out-reason.did-not-finish',
  'did-not-start': 'runner-profile.out-reason.did-not-start',
} as const;

const SPLIT_BAR_CLASS_BY_BEST: Readonly<Record<'best' | 'other', string>> = {
  best: 'bg-rust',
  other: 'bg-forest',
};

const SECTION_LABEL_CLASS =
  'm-0 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-ink-3';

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
  const toggleFollow = useToggleFollow(liveSlug);
  const nowMs = useSyncExternalStore(subscribeClock, getCurrentTime, readServerTime);

  const entry = findRankedEntry(
    [...(standings.data?.standings.ranked ?? []), ...(standings.data?.standings.relayRanked ?? [])],
    runnerSlug,
  );
  const punchRows = punches.data?.punches ?? [];
  const isFollowing = new Set(followed.data?.runnerSlugs ?? EMPTY_FOLLOWED).has(runnerSlug);

  return (
    <>
      <Show when={runner.isError}>
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <Card>
            <CardBody className="font-mono text-[12px] text-danger">
              {t('runner-profile.not-found')}
            </CardBody>
          </Card>
        </div>
      </Show>
      <Show when={isLoadingRunnerProfile(runner.isError, runner.data !== undefined)}>
        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <Card>
            <CardBody className="text-ink-3">{t('common.loading')}</CardBody>
          </Card>
        </div>
      </Show>
      {listPresent(runner.data?.runner).map((profile) => {
        const rank = formatCurrentRank(entry?.rank, t('common.ex-aequo'), t('common.empty-value'));
        return (
          <div
            className="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4 sm:p-6"
            key={profile.slug}
          >
            <header className="flex items-start gap-3 border-2 border-ink bg-forest p-4 text-paper">
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-paper/70">
                  {t('runner-profile.eyebrow')}
                  {listPresent(edition.data?.edition).map((shown) => ` · ${shown.displayName}`)}
                </span>
                <h1 className="m-0 break-words font-display text-[32px] font-black uppercase leading-none">
                  {profile.displayName}
                </h1>
                <span className="font-mono text-[12px] uppercase">
                  {listPresent(profile.bib).map((bib) => t('runner-profile.header', { bib, rank }))}
                  <Show when={profile.bib === null}>
                    {t('runner-profile.header-no-bib', { rank })}
                  </Show>
                </span>
              </div>
              <Show when={liveSlug !== ''}>
                <FollowStar
                  runnerName={profile.displayName}
                  isFollowing={isFollowing}
                  isPending={toggleFollow.isPending}
                  onToggle={() => {
                    toggleFollow.mutate({ runnerSlug, isFollowing });
                  }}
                />
              </Show>
            </header>
            <Show when={toggleFollow.isError}>
              <p role="alert" className="m-0 font-mono text-[12px] text-danger">
                {t('follow.failed')}
              </p>
            </Show>

            {listPresent(entry).map((ranked) => {
              const standing = selectRunnerStanding(ranked.status);
              return (
                <div key="standing" className="flex flex-col gap-4">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="border-2 border-ink bg-ink px-3 py-1 font-mono text-[12px] font-semibold uppercase text-paper">
                      {t(STANDING_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
                    </span>
                    <span className="font-mono text-[12px] uppercase text-ink-3">
                      {t('runner-profile.validated-count', {
                        count: countValidPunches(punchRows),
                      })}
                    </span>
                  </div>
                  <Show when={standing.kind !== 'in-race'}>
                    <section className="flex items-center justify-between gap-4 border-2 border-rust bg-card p-4">
                      <div className="flex flex-col gap-1">
                        <strong className="font-display text-[22px] font-black uppercase text-rust">
                          {t(OUT_TITLE_KEY_BY_KIND[standing.kind])}
                        </strong>
                        <span className="font-mono text-[12px] text-ink-3">
                          {t(OUT_REASON_KEY_BY_KIND[standing.kind], { loop: standing.loopIndex })}
                        </span>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className={SECTION_LABEL_CLASS}>
                          {t('runner-profile.final-rank')}
                        </span>
                        <strong className="font-display text-[28px] font-black">{rank}</strong>
                      </div>
                    </section>
                  </Show>
                  <Show when={isShowingLivePosition(standing, liveSlug)}>
                    {listPresent(edition.data?.edition).map((liveEdition) => {
                      const focus = buildRunnerFocus({
                        edition: liveEdition,
                        entry: ranked,
                        stations: settings.data?.registration.stations ?? EMPTY_STATIONS,
                        passages: passages.data?.passages ?? EMPTY_PASSAGES,
                        loopFinishes: punchRows.filter((punch) => punch.voidedAt === null),
                        nowMs,
                      });
                      return (
                        <section
                          key={liveEdition.slug}
                          className="flex flex-col gap-3 border-2 border-ink bg-card p-4"
                        >
                          <h2 className={SECTION_LABEL_CLASS}>{t('runner-profile.position')}</h2>
                          <StationTimeline nodes={focus.nodes} loopIndex={focus.loopIndex} />
                          {listPresent(selectLastSighting(focus.nodes)).map((node) => (
                            <p key={node.key} className="m-0 font-mono text-[12px] text-ink-3">
                              {t('runner-profile.last-seen', {
                                place: nameTimelineNode(node, t),
                                time: formatHourMinute(new Date(node.passedAt ?? 0)),
                              })}
                            </p>
                          ))}
                        </section>
                      );
                    })}
                  </Show>
                </div>
              );
            })}

            {listPresent(edition.data?.edition).map((timedEdition) => {
              const summary = summariseRunnerSplits(timedEdition, punchRows);
              return (
                <section
                  key="splits"
                  aria-label={t('runner-profile.splits-label')}
                  className="flex flex-col gap-3 border-2 border-ink bg-card p-4"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className={SECTION_LABEL_CLASS}>{t('runner-profile.splits-label')}</h2>
                    <span className="font-mono text-[12px] uppercase text-ink-3">
                      {listPresent(summary.bestMs).map((bestMs) =>
                        t('runner-profile.best', { duration: formatLoopDuration(bestMs) }),
                      )}
                      {listPresent(summary.averageMs).map(
                        (averageMs) =>
                          ` · ${t('runner-profile.average', { duration: formatLoopDuration(averageMs) })}`,
                      )}
                    </span>
                  </div>
                  <Show when={summary.splits.length === 0}>
                    <p className="m-0 text-ink-3">{t('runner-profile.no-loop')}</p>
                  </Show>
                  <ol className="m-0 flex list-none flex-col gap-1.5 p-0">
                    {summary.splits.map((split) => (
                      <li
                        key={split.loopIndex}
                        className="grid grid-cols-[2.5rem_minmax(0,1fr)_3.5rem] items-center gap-2"
                      >
                        <span className="font-mono text-[12px] text-ink-3">
                          {t('common.loop-short', { loop: split.loopIndex })}
                        </span>
                        <span className="block h-3 bg-line">
                          <span
                            className={clsx(
                              'block h-3',
                              SPLIT_BAR_CLASS_BY_BEST[split.isBest ? 'best' : 'other'],
                            )}
                            style={{ width: `${Math.round(split.barFraction * PERCENT)}%` }}
                          />
                        </span>
                        <span className="text-right font-mono text-[12px] tabular-nums">
                          {formatLoopDuration(split.durationMs)}
                        </span>
                      </li>
                    ))}
                  </ol>
                </section>
              );
            })}
          </div>
        );
      })}
    </>
  );
}
