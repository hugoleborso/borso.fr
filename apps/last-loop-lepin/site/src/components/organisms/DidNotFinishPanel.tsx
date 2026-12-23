import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listWhen } from '../../lib/optional.utils';
import { useCatchupPunch, useRecordDidNotFinish } from '../../lib/queries/punches';
import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';
import { recordAnalyticsEvent } from '../../observability/sentry';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { AdminRunnerRow } from '../molecules/AdminRunnerRow';
import { type AdminErrorMessage, selectPunchError } from './admin-errors.core';
import {
  selectMissedLoop,
  selectOutAtLoop,
  selectOutReasonKey,
  splitByDidNotFinish,
} from './did-not-finish.core';

interface DidNotFinishPanelProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly isFinishPrompted: boolean;
}

type DidNotFinishView = 'pending' | 'out' | 'in-race';

const VIEWS: readonly DidNotFinishView[] = ['pending', 'out', 'in-race'];

const VIEW_LABEL_KEY = {
  pending: 'admin.did-not-finish.segment.pending',
  out: 'admin.did-not-finish.segment.out',
  'in-race': 'admin.did-not-finish.segment.in-race',
} as const satisfies Readonly<Record<DidNotFinishView, string>>;

const EMPTY_KEY = {
  pending: 'admin.did-not-finish.pending-empty',
  out: 'admin.did-not-finish.reinstate-empty',
  'in-race': 'admin.did-not-finish.withdrawal-empty',
} as const satisfies Readonly<Record<DidNotFinishView, string>>;

// @FollowsBlueprint organism-mutation-panel
export function DidNotFinishPanel({ edition, ranked, isFinishPrompted }: DidNotFinishPanelProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<DidNotFinishView>('pending');
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  const recordDidNotFinish = useRecordDidNotFinish();
  const catchupPunch = useCatchupPunch();
  const lists = splitByDidNotFinish(ranked);

  function reportFailure(error: unknown, runnerName: string): void {
    setBusySlug(null);
    setFailure(selectPunchError(error, runnerName));
  }

  function confirmOut(entry: RankedRunnerDto): void {
    setBusySlug(entry.runner.slug);
    setFailure(null);
    recordDidNotFinish.mutate(
      {
        editionSlug: edition.slug,
        runnerSlug: entry.runner.slug,
        outAtLoop: selectOutAtLoop(entry),
        reason: 'manual',
      },
      {
        onSuccess: () => {
          setBusySlug(null);
          recordAnalyticsEvent('dnf_validated', {
            editionSlug: edition.slug,
            runnerSlug: entry.runner.slug,
          });
        },
        onError: (error: unknown) => {
          reportFailure(error, entry.runner.displayName);
        },
      },
    );
  }

  function withdraw(entry: RankedRunnerDto): void {
    const isConfirmed = globalThis.confirm(
      t('admin.did-not-finish.withdraw-confirm', {
        name: entry.runner.displayName,
        loop: selectMissedLoop(entry),
      }),
    );
    for (const confirmed of listWhen(isConfirmed, entry)) {
      confirmOut(confirmed);
    }
  }

  function reinstate(entry: RankedRunnerDto): void {
    const loopIndex = selectMissedLoop(entry);
    const isConfirmed = globalThis.confirm(
      t('admin.did-not-finish.catch-up-confirm', {
        name: entry.runner.displayName,
        loop: loopIndex,
      }),
    );
    for (const confirmed of listWhen(isConfirmed, entry)) {
      setBusySlug(confirmed.runner.slug);
      setFailure(null);
      catchupPunch.mutate(
        { editionSlug: edition.slug, runnerSlug: confirmed.runner.slug, loopIndex },
        {
          onSuccess: () => {
            setBusySlug(null);
            recordAnalyticsEvent('correction_applied', {
              editionSlug: edition.slug,
              runnerSlug: confirmed.runner.slug,
            });
          },
          onError: (error: unknown) => {
            reportFailure(error, confirmed.runner.displayName);
          },
        },
      );
    }
  }

  const entriesByView: Readonly<Record<DidNotFinishView, readonly RankedRunnerDto[]>> = {
    pending: lists.awaitingConfirmation,
    out: lists.allOut,
    'in-race': lists.stillRunning,
  };
  const isBusy = busySlug !== null;
  const reinstateButton = (entry: RankedRunnerDto) => (
    <Button
      size="small"
      onClick={() => {
        reinstate(entry);
      }}
      disabled={isBusy}
    >
      {t('admin.did-not-finish.catch-up')}
    </Button>
  );
  const rowByView: Readonly<Record<DidNotFinishView, (entry: RankedRunnerDto) => ReactNode>> = {
    pending: (entry) => (
      <AdminRunnerRow
        key={entry.runner.slug}
        mark={t('common.loop-short', { loop: selectOutAtLoop(entry) })}
        displayName={entry.runner.displayName}
        detail={t('admin.did-not-finish.missed-top', { loop: selectOutAtLoop(entry) })}
        actions={
          <>
            {reinstateButton(entry)}
            <Button
              variant="danger"
              size="small"
              onClick={() => {
                confirmOut(entry);
              }}
              disabled={isBusy}
            >
              {t('admin.did-not-finish.confirm-action')}
            </Button>
          </>
        }
      />
    ),
    out: (entry) => (
      <AdminRunnerRow
        key={entry.runner.slug}
        mark={t('common.loop-short', { loop: selectMissedLoop(entry) })}
        displayName={entry.runner.displayName}
        detail={t('admin.did-not-finish.reason-line', {
          reason: t(selectOutReasonKey(entry)),
          loop: selectMissedLoop(entry),
        })}
        actions={reinstateButton(entry)}
      />
    ),
    'in-race': (entry) => (
      <AdminRunnerRow
        key={entry.runner.slug}
        mark={t('common.loop-short', { loop: selectOutAtLoop(entry) })}
        displayName={entry.runner.displayName}
        detail={t('admin.did-not-finish.last-loop', { loop: selectOutAtLoop(entry) })}
        actions={
          <Button
            variant="danger"
            size="small"
            onClick={() => {
              withdraw(entry);
            }}
            disabled={isBusy}
          >
            {t('admin.did-not-finish.withdraw-action')}
          </Button>
        }
      />
    ),
  };
  const shown = entriesByView[view];
  const isSaidByPrompt = view === 'in-race' && isFinishPrompted;

  return (
    <>
      <SegmentedChoice
        label={t('admin.tab.did-not-finish')}
        options={VIEWS.map((value) => ({
          value,
          label: t(VIEW_LABEL_KEY[value], { total: entriesByView[value].length }),
        }))}
        selected={view}
        onSelect={setView}
      />
      <Show when={failure !== null}>
        <ErrorText>{t(failure?.key ?? 'common.error-detail', failure?.parameters)}</ErrorText>
      </Show>
      <Show when={shown.length === 0 && !isSaidByPrompt}>
        <p className="m-0 text-ink-3">{t(EMPTY_KEY[view])}</p>
      </Show>
      <Show when={shown.length > 0}>
        <ul
          // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners of the chosen state are the one list of this screen.
          className="m-0 min-h-0 list-none overflow-y-auto border-2 border-ink bg-bg-elev p-0"
        >
          {shown.map(rowByView[view])}
        </ul>
      </Show>
    </>
  );
}
