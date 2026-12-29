import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatLoopIndex } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { selectNameSize } from '../../lib/name-size.utils';
import { listPresent } from '../../lib/optional.utils';
import { usePublicRegistrationSettings } from '../../lib/queries/edition-settings.queries';
import {
  useDeletePassage,
  useEditionPassages,
  useRecordPassage,
  useRunnersPassing,
} from '../../lib/queries/passages.queries';
import { useRegisterPunch, useRunnersBeingPunched, useVoidPunch } from '../../lib/queries/punches';
import type { RaceEditionDto, RankedRunnerDto, RunnerDto, StationDto } from '../../lib/race.types';
import { recordAnalyticsEvent } from '../../observability/sentry';
import { type FilterChip, FilterChips } from '../atoms/FilterChips';
import { HeadlineTicket } from '../atoms/HeadlineTicket';
import { Select } from '../atoms/Select';
import { Show } from '../atoms/Show';
import { UndoBar } from '../atoms/UndoBar';
import { type AdminErrorMessage, selectPunchError } from './admin-errors.core';
import { BibKeypad } from './BibKeypad';
import {
  buildUndoRequests,
  collectStationPassers,
  describeRunnerForPunch,
  countPunchedTiles,
  EMPTY_PUNCH_OVERLAY,
  filterPunchTiles,
  FINISH_PLACE,
  type LastMark,
  listPunchTiles,
  listStationTiles,
  projectPunchLoopClock,
  type PunchMode,
  type PunchOverlay,
  type PunchTileFilter,
  type PunchTileTone,
  readPunchId,
  selectPunchTileTone,
  selectRunnerBibText,
  withoutPendingPunch,
  withPendingPunch,
  withPunchBack,
} from './punch-panel.core';
import { PunchModeSwitch } from './PunchModeSwitch';
import { RaceOverBanner } from './RaceOverBanner';
import { hasEditionEnded } from './spectator.core';

const EMPTY_STATIONS: readonly StationDto[] = [];
const EMPTY_PASSAGES: readonly {
  readonly runnerSlug: string;
  readonly stationId: string;
  readonly loopIndex: number;
}[] = [];

const TILE_CLASS =
  'flex min-h-16 w-full min-w-0 flex-col items-center justify-center gap-0.5 border-2 border-ink px-[3px] py-1 transition-transform duration-150 active:scale-[0.97] disabled:cursor-progress disabled:opacity-60';

const TILE_CLASS_BY_TONE: Readonly<Record<PunchTileTone, string>> = {
  pending: 'bg-bg-elev text-ink',
  punched: 'bg-forest text-paper',
  late: 'bg-bg-elev text-ink border-warn',
};

interface PunchPanelProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly now: Date;
  readonly isFinishPrompted: boolean;
  readonly isFailureShown: boolean;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

/**
 * @Blueprint organism-mutation-panel
 * @BlueprintName Organism Mutation Panel
 * @BlueprintUsage Use for a panel whose controls each fire a mutation and have to look applied before the server answers.
 * @BlueprintDescription Each tile's click handler writes an immutable overlay through `withPendingPunch` and then awaits `mutateAsync`, whose refusal puts the overlay back with `withoutPendingPunch` and reaches the page even once the panel is gone, so the optimistic state is a value rather than an effect watching the request. A tile waits for its own write alone, read from the library's cache with `useMutationState`, because `isPending` of a mutation speaks of its last send whatever runner it was about. The overlay carries the loop it belongs to, so the next loop simply stops matching it and nothing has to clear it. The tiles themselves come from `listPunchTiles`, a pure projection over the standings, the clock and the overlay.
 */
export function PunchPanel({
  edition,
  ranked,
  now,
  isFinishPrompted,
  isFailureShown,
  onFailureChange,
}: PunchPanelProps) {
  const { t } = useTranslation();
  const [overlay, setOverlay] = useState<PunchOverlay>(EMPTY_PUNCH_OVERLAY);
  const [mode, setMode] = useState<PunchMode>('grid');
  const [tileFilter, setTileFilter] = useState<PunchTileFilter>('to-punch');
  const [punchPlace, setPunchPlace] = useState<string>(FINISH_PLACE);
  const [lastMark, setLastMark] = useState<LastMark | null>(null);
  const registerPunch = useRegisterPunch();
  const recordPassage = useRecordPassage();
  const voidPunch = useVoidPunch();
  const deletePassage = useDeletePassage();
  const runnersBeingPunched = useRunnersBeingPunched();
  const runnersPassing = useRunnersPassing(punchPlace);
  const settings = usePublicRegistrationSettings(edition.slug);
  const passages = useEditionPassages(edition.slug);
  // eslint-disable-next-line borso/no-default-on-unread-data -- a place not read is not offered, and no sentence says there is none
  const stations = settings.data?.registration.stations ?? EMPTY_STATIONS;

  if (hasEditionEnded(edition, now.getTime())) return <RaceOverBanner editionSlug={edition.slug} />;

  const clock = projectPunchLoopClock(edition.startsAt, edition.intervalMinutes, now.getTime());
  const loopIndex = clock.currentLoopIndex;
  const station = stations.find((candidate) => candidate.id === punchPlace) ?? null;
  const tiles =
    station === null
      ? listPunchTiles(ranked, clock, overlay)
      : listStationTiles(
          ranked,
          clock,
          overlay,
          collectStationPassers(passages.data?.passages ?? EMPTY_PASSAGES, station.id, loopIndex),
        );
  const runnersBeingMarked = station === null ? runnersBeingPunched : runnersPassing;
  const punchedCount = countPunchedTiles(tiles);
  const hasReadPassers = station === null || passages.data !== undefined;
  const unread = t('common.empty-value');
  const tileFilterChips: readonly FilterChip<PunchTileFilter>[] = [
    {
      value: 'to-punch',
      label: t('admin.punch.filter-to-punch', {
        total: hasReadPassers ? tiles.length - punchedCount : unread,
      }),
      tone: 'alert',
    },
    {
      value: 'punched',
      label: t('admin.punch.filter-punched', { total: hasReadPassers ? punchedCount : unread }),
      tone: 'done',
    },
  ];

  function undoPending(runner: RunnerDto, error: unknown): void {
    setOverlay((current) => withoutPendingPunch(current, loopIndex, runner.slug));
    onFailureChange(selectPunchError(error, runner.displayName));
  }

  function markRunner(runner: RunnerDto): void {
    onFailureChange(null);
    setOverlay((current) => withPendingPunch(current, loopIndex, runner.slug));
    if (station !== null) {
      void recordPassage
        .mutateAsync({
          editionSlug: edition.slug,
          runnerSlug: runner.slug,
          loopIndex,
          stationId: station.id,
        })
        .then(
          () => {
            setLastMark({
              kind: 'passage',
              stationId: station.id,
              runnerSlug: runner.slug,
              label: describeRunnerForPunch(runner),
              loopIndex,
            });
          },
          (error: unknown) => {
            undoPending(runner, error);
          },
        );
      return;
    }
    void registerPunch.mutateAsync({ editionSlug: edition.slug, runnerSlug: runner.slug }).then(
      (body: unknown) => {
        recordAnalyticsEvent('loop_punched', {
          editionSlug: edition.slug,
          runnerSlug: runner.slug,
        });
        const punchId = readPunchId(body);
        if (punchId === null) return;
        setLastMark({
          kind: 'punch',
          punchId,
          runnerSlug: runner.slug,
          label: describeRunnerForPunch(runner),
          loopIndex,
        });
      },
      (error: unknown) => {
        undoPending(runner, error);
      },
    );
  }

  function undoLastMark(mark: LastMark): void {
    onFailureChange(null);
    setLastMark(null);
    setOverlay((current) => withoutPendingPunch(current, mark.loopIndex, mark.runnerSlug));
    const onError = (error: unknown) => {
      const refusal = selectPunchError(error, mark.label);
      onFailureChange(refusal);
      if (refusal.key === 'admin.punch.punch-gone') return;
      setLastMark((current) => current ?? mark);
      setOverlay((current) => withPunchBack(current, mark.loopIndex, mark.runnerSlug));
    };
    const requests = buildUndoRequests(mark, edition.slug);
    for (const variables of listPresent(requests.voidPunch))
      voidPunch.mutateAsync(variables).catch(onError);
    for (const variables of listPresent(requests.deletePassage)) {
      deletePassage.mutateAsync(variables).catch(onError);
    }
  }

  function selectPunchPlace(next: string): void {
    setPunchPlace(next);
    setOverlay(EMPTY_PUNCH_OVERLAY);
    setLastMark(null);
  }

  const lastMarkBar = listPresent(lastMark).map((mark) => (
    <UndoBar
      key="last-mark"
      shape={selectLabel(mode === 'grid', 'row', 'cell')}
      name={mark.label}
      nameSize={selectNameSize(mark.label)}
      loop={t('common.loop-short', { loop: formatLoopIndex(mark.loopIndex) })}
      actionLabel={t('admin.punch.undo-action')}
      onUndo={() => {
        undoLastMark(mark);
      }}
    />
  ));

  return (
    <section aria-label={t('admin.tab.punch')} className="flex min-h-0 flex-1 flex-col gap-1.5">
      <HeadlineTicket
        headline={t('admin.punch.ticket.loop', { loop: loopIndex })}
        stubLabel={t('admin.punch.ticket.top-label')}
        stubValue={t('admin.punch.ticket.top-minutes', { minutes: clock.minutesToNextTop })}
        stubNote={t('admin.punch.ticket.punched', {
          punched: hasReadPassers ? punchedCount : unread,
          runners: tiles.length,
        })}
        isTight={isFinishPrompted || isFailureShown}
      />
      <div className="grid shrink-0 auto-cols-fr grid-flow-col gap-1.5">
        <Show when={stations.length > 0}>
          <label className="contents" htmlFor="punch-place">
            <span className="sr-only">{t('admin.punch.place-label')}</span>
            <Select
              id="punch-place"
              value={punchPlace}
              options={[
                { value: FINISH_PLACE, label: t('admin.punch.place-finish') },
                ...stations.map((candidate) => ({ value: candidate.id, label: candidate.name })),
              ]}
              onSelect={selectPunchPlace}
            />
          </label>
        </Show>
        <PunchModeSwitch mode={mode} onModeChange={setMode} />
      </div>
      <Show when={tiles.length === 0 && !isFinishPrompted}>
        <div className="text-ink-3">{t('admin.punch.nobody')}</div>
      </Show>
      <Show when={mode === 'grid'}>
        <FilterChips chips={tileFilterChips} selected={tileFilter} onSelect={setTileFilter} />
        <ul
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The bibs are the one list of this screen.
          className="m-0 grid min-h-0 list-none grid-cols-4 content-start gap-1 overflow-y-auto p-0 sm:grid-cols-8 sm:gap-1.5 lg:grid-cols-10"
        >
          {filterPunchTiles(tiles, tileFilter).map((tile) => {
            const tone = selectPunchTileTone(tile.isPunched, tile.isLate);
            const runner = tile.entry.runner;
            return (
              <li key={runner.slug} className="flex min-w-0">
                <button
                  type="button"
                  className={clsx(TILE_CLASS, TILE_CLASS_BY_TONE[tone])}
                  data-tone={tone}
                  aria-label={t('admin.punch.tile-label', {
                    runner: describeRunnerForPunch(runner),
                  })}
                  onClick={() => {
                    markRunner(runner);
                  }}
                  disabled={runnersBeingMarked.has(runner.slug)}
                >
                  <span className="font-display type-24 leading-none tabular-nums">
                    {selectRunnerBibText(runner.bib)}
                  </span>
                  <span className="max-w-full break-words font-display text-[11px] font-bold leading-tight tracking-[-0.02em] lg:text-[13px] lg:tracking-normal">
                    {runner.displayName}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Show>
      <Show when={mode === 'keypad'}>
        <BibKeypad
          tiles={tiles}
          runnersBeingMarked={runnersBeingMarked}
          isTight={isFailureShown}
          onPunch={markRunner}
          lastMark={lastMarkBar}
        />
      </Show>
      <Show when={mode === 'grid'}>{lastMarkBar}</Show>
    </section>
  );
}
