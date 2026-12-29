import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { listWhen } from '../../lib/optional.utils';
import {
  useCatchupPunch,
  useRecordDidNotFinish,
  useRunnersChangingStanding,
} from '../../lib/queries/punches';
import type { RaceEditionDto, RankedRunnerDto } from '../../lib/race.types';
import { recordAnalyticsEvent } from '../../observability/sentry';
import { Button } from '../atoms/Button';
import { Show } from '../atoms/Show';
import { SegmentedChoice } from '../atoms/SegmentedChoice';
import { AdminRunnerRow } from '../molecules/AdminRunnerRow';
import {
  selectMissedLoop,
  selectOutAtLoop,
  selectOutReasonKey,
  splitByDidNotFinish,
} from './did-not-finish.core';
import { type ReportFailure, sendAbout } from './send-about.utils';

interface DidNotFinishPanelProps {
  readonly edition: RaceEditionDto;
  readonly ranked: readonly RankedRunnerDto[];
  readonly isFinishPrompted: boolean;
  readonly onFailureChange: ReportFailure;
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
export function DidNotFinishPanel({
  edition,
  ranked,
  isFinishPrompted,
  onFailureChange,
}: DidNotFinishPanelProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<DidNotFinishView>('pending');
  const recordDidNotFinish = useRecordDidNotFinish();
  const catchupPunch = useCatchupPunch();
  const runnersChangingStanding = useRunnersChangingStanding();
  const lists = splitByDidNotFinish(ranked);

  function confirmOut(entry: RankedRunnerDto): void {
    const target = { editionSlug: edition.slug, runnerSlug: entry.runner.slug };
    sendAbout(onFailureChange, {
      send: recordDidNotFinish,
      variables: { ...target, outAtLoop: selectOutAtLoop(entry), reason: 'manual' },
      about: entry.runner.displayName,
      onSent: () => {
        recordAnalyticsEvent('dnf_validated', target);
      },
    });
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
      const target = { editionSlug: edition.slug, runnerSlug: confirmed.runner.slug };
      sendAbout(onFailureChange, {
        send: catchupPunch,
        variables: { ...target, loopIndex },
        about: confirmed.runner.displayName,
        onSent: () => {
          recordAnalyticsEvent('correction_applied', target);
        },
      });
    }
  }

  const entriesByView: Readonly<Record<DidNotFinishView, readonly RankedRunnerDto[]>> = {
    pending: lists.awaitingConfirmation,
    out: lists.allOut,
    'in-race': lists.stillRunning,
  };
  const reinstateButton = (entry: RankedRunnerDto) => (
    <Button
      size="small"
      onClick={() => {
        reinstate(entry);
      }}
      disabled={runnersChangingStanding.has(entry.runner.slug)}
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
              disabled={runnersChangingStanding.has(entry.runner.slug)}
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
            disabled={runnersChangingStanding.has(entry.runner.slug)}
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
