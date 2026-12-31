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
  useSendsOfPassages,
} from '../../lib/queries/passages.queries';
import { useRegisterPunch, useSendsOfPunches, useVoidPunch } from '../../lib/queries/punches';
import type { RaceEditionDto, RankedRunnerDto, RunnerDto, StationDto } from '../../lib/race.types';
import { recordAnalyticsEvent } from '../../observability/sentry';
import { type FilterChip, FilterChips } from '../atoms/FilterChips';
import { HeadlineTicket } from '../atoms/HeadlineTicket';
import { Select } from '../atoms/Select';
import { Show } from '../atoms/Show';
import { UndoBar } from '../atoms/UndoBar';
import type { Refusal, SendSubject } from './admin-errors.core';
import { BibKeypad } from './BibKeypad';
import {
  buildUndoRequests,
  describePunchPanel,
  selectMarkFact,
  describeRunnerForPunch,
  EMPTY_PUNCH_OVERLAY,
  FINISH_PLACE,
  type LastMark,
  projectPunchLoopClock,
  type PunchMode,
  type PunchOverlay,
  type PunchTileFilter,
  type PunchTileTone,
  readPunchId,
  selectRunnerBibText,
  withoutPendingPunch,
  withPendingPunch,
  withPunchBack,
} from './punch-panel.core';
import { PunchModeSwitch } from './PunchModeSwitch';
import { RaceOverBanner } from './RaceOverBanner';
import { type ReportFailure, sendAbout, type SendOf } from './send-about.utils';
import { hasEditionEnded } from './spectator.core';

const EMPTY_STATIONS: readonly StationDto[] = [];
const NO_SLUG: ReadonlySet<string> = new Set();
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
  readonly onFailureChange: ReportFailure;
}

/**
 * @Blueprint organism-mutation-panel
 * @BlueprintName Organism Mutation Panel
 * @BlueprintUsage Use for a panel whose controls each fire a mutation and have to look applied before the server answers. Read everything, then let one pure function return the finished view, and only draw it here.
 * @BlueprintDescription Each tile's click handler writes an immutable overlay through `withPendingPunch` and then sends the write through `sendAbout`, whose refusal names the runner, puts the overlay back with `withoutPendingPunch` and reaches the page even once the panel is gone, so the optimistic state is a value rather than an effect watching the request. A tile waits for its own write alone, asked with `isPendingFor` and the race and runner it names, because several writes leave together. The tile stays at its place until another filter or place is chosen, so no other runner slides under a second tap. The overlay carries the loop it belongs to, so the next loop simply stops matching it and nothing has to clear it. Every fact the panel reads goes to `describePunchPanel`, one pure function that answers the finished view: which tiles show, in which tone, which are held and what the counts say. The markup reads that view and decides nothing.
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
  const [slugsKeptInPlace, setSlugsKeptInPlace] = useState<ReadonlySet<string>>(NO_SLUG);
  const [punchPlace, setPunchPlace] = useState<string>(FINISH_PLACE);
  const [lastMark, setLastMark] = useState<LastMark | null>(null);
  const registerPunch = useRegisterPunch();
  const recordPassage = useRecordPassage();
  const voidPunch = useVoidPunch();
  const deletePassage = useDeletePassage();
  const punches = useSendsOfPunches();
  const passagesSent = useSendsOfPassages();
  const settings = usePublicRegistrationSettings(edition.slug);
  const passages = useEditionPassages(edition.slug);
  // eslint-disable-next-line borso/no-default-on-unread-data -- a place not read is not offered, and no sentence says there is none
  const stations = settings.data?.registration.stations ?? EMPTY_STATIONS;

  if (hasEditionEnded(edition, now.getTime())) return <RaceOverBanner editionSlug={edition.slug} />;

  const clock = projectPunchLoopClock(edition.startsAt, edition.intervalMinutes, now.getTime());
  const loopIndex = clock.currentLoopIndex;
  const station = stations.find((candidate) => candidate.id === punchPlace) ?? null;
  function isBeingMarked(runnerSlug: string): boolean {
    const target = { editionSlug: edition.slug, runnerSlug };
    return station === null
      ? punches.isPendingFor(target)
      : passagesSent.isPendingFor({ ...target, stationId: station.id });
  }

  const { tiles, shownTiles, counts, isTicketTight, isNobodyNoteShown } = describePunchPanel({
    ranked,
    clock,
    overlay,
    stationId: station?.id ?? null,
    passages: passages.data?.passages,
    isBeingMarked,
    filter: tileFilter,
    slugsKeptInPlace,
    isFinishPrompted,
    isFailureShown,
  });
  const unread = t('common.empty-value');
  const tileFilterChips: readonly FilterChip<PunchTileFilter>[] = [
    {
      value: 'to-punch',
      label: t('admin.punch.filter-to-punch', {
        total: counts?.toPunch ?? unread,
      }),
      tone: 'alert',
    },
    {
      value: 'punched',
      label: t('admin.punch.filter-punched', { total: counts?.punched ?? unread }),
      tone: 'done',
    },
  ];

  function sendMark<Variables>(
    runner: RunnerDto,
    fact: SendSubject['fact'],
    send: SendOf<Variables>,
    variables: Variables,
    onSent: (answer: unknown) => void,
  ): void {
    setOverlay((current) => withPendingPunch(current, loopIndex, runner.slug));
    sendAbout(onFailureChange, {
      send,
      variables,
      about: { fact, name: runner.displayName },
      onSent,
      onRefused: () => {
        setOverlay((current) => withoutPendingPunch(current, loopIndex, runner.slug));
      },
    });
  }

  function markRunner(runner: RunnerDto): void {
    const target = { editionSlug: edition.slug, runnerSlug: runner.slug };
    const mark = {
      runnerSlug: runner.slug,
      name: runner.displayName,
      label: describeRunnerForPunch(runner),
      loopIndex,
    };
    if (station !== null) {
      sendMark(
        runner,
        selectMarkFact({ ...target, loopIndex, stationId: station.id }),
        recordPassage,
        { ...target, loopIndex, stationId: station.id },
        () => {
          setLastMark({ kind: 'passage', stationId: station.id, ...mark });
        },
      );
      return;
    }
    sendMark(runner, selectMarkFact(target), registerPunch, target, (body) => {
      recordAnalyticsEvent('loop_punched', target);
      const punchId = readPunchId(body);
      if (punchId === null) return;
      setLastMark({ kind: 'punch', punchId, ...mark });
    });
  }

  function undoLastMark(mark: LastMark): void {
    setLastMark(null);
    setOverlay((current) => withoutPendingPunch(current, mark.loopIndex, mark.runnerSlug));
    const undo = {
      about: { fact: selectMarkFact(mark), name: mark.name },
      onRefused: (refusal: Refusal) => {
        if (refusal.reason === 'admin.punch.punch-gone') return;
        setLastMark((current) => current ?? mark);
        setOverlay((current) => withPunchBack(current, mark.loopIndex, mark.runnerSlug));
      },
    };
    const requests = buildUndoRequests(mark, edition.slug);
    for (const variables of listPresent(requests.voidPunch)) {
      sendAbout(onFailureChange, { ...undo, send: voidPunch, variables });
    }
    for (const variables of listPresent(requests.deletePassage)) {
      sendAbout(onFailureChange, { ...undo, send: deletePassage, variables });
    }
  }

  function selectTileFilter(next: PunchTileFilter): void {
    setTileFilter(next);
    setSlugsKeptInPlace(NO_SLUG);
  }

  function selectPunchPlace(next: string): void {
    setSlugsKeptInPlace(NO_SLUG);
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
          punched: counts?.punched ?? unread,
          runners: tiles.length,
        })}
        isTight={isTicketTight}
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
      <Show when={isNobodyNoteShown}>
        <div className="text-ink-3">{t('admin.punch.nobody')}</div>
      </Show>
      <Show when={mode === 'grid'}>
        <FilterChips chips={tileFilterChips} selected={tileFilter} onSelect={selectTileFilter} />
        <ul
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The bibs are the one list of this screen.
          className="m-0 grid min-h-0 list-none grid-cols-4 content-start gap-1 overflow-y-auto p-0 sm:grid-cols-8 sm:gap-1.5 lg:grid-cols-10"
        >
          {shownTiles.map((tile) => {
            const runner = tile.entry.runner;
            return (
              <li key={runner.slug} className="flex min-w-0">
                <button
                  type="button"
                  className={clsx(TILE_CLASS, TILE_CLASS_BY_TONE[tile.tone])}
                  data-tone={tile.tone}
                  aria-label={t('admin.punch.tile-label', {
                    runner: describeRunnerForPunch(runner),
                  })}
                  onClick={() => {
                    setSlugsKeptInPlace((current) => new Set([...current, runner.slug]));
                    markRunner(runner);
                  }}
                  disabled={tile.isHeld}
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
          isTight={isFailureShown}
          onPunch={markRunner}
          lastMark={lastMarkBar}
        />
      </Show>
      <Show when={mode === 'grid'}>{lastMarkBar}</Show>
    </section>
  );
}
