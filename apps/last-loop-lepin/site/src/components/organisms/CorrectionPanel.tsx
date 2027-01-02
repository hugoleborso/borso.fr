import clsx from 'clsx';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatHourMinute } from '../../lib/formatters.utils';
import { selectLabel } from '../../lib/label.utils';
import { listPresent } from '../../lib/optional.utils';
import { useCorrectPunch, useRunnerPunches, useVoidPunch } from '../../lib/queries/punches';
import { useRunnerRoster } from '../../lib/queries/runners';
import { useLiveEvents } from '../../lib/queries/standings';
import type { RaceEditionDto, RunnerDto } from '../../lib/race.types';
import { recordAnalyticsEvent } from '../../observability/sentry';
import { WhenRead } from '../molecules/WhenRead';
import { Button } from '../atoms/Button';
import { Card, CardBody } from '../atoms/Card';
import { Pill } from '../atoms/Pill';
import { Show } from '../atoms/Show';
import { TimeOfDayField } from '../molecules/TimeOfDayField';
import {
  type AdminErrorMessage,
  isChangedMeanwhile,
  selectCorrectionError,
  selectPunchError,
} from './admin-errors.core';
import {
  buildCorrectedFinishedAt,
  countRunnerLoopFinishes,
  dropDraftMadeOverAnotherTime,
  keepLaterDraft,
  selectPunchTone,
  selectSeenTime,
  selectToggledRunner,
  type TimeDraft,
} from './correction-panel.core';

const PUNCH_ROW_CLASS =
  'grid grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 min-w-0 px-3 py-2.5 short:grid-cols-[24px_minmax(0,1fr)_auto_auto] short:gap-x-1 short:px-0 short:py-1 border-b border-line-soft sm:grid-cols-[32px_minmax(0,1fr)_auto_auto] sm:px-5';

const PUNCH_TIME_CELL_CLASS =
  'col-span-2 col-start-2 row-start-2 short:col-span-1 short:col-start-auto short:row-start-auto sm:col-span-1 sm:col-start-auto sm:row-start-auto max-[374px]:col-span-3! max-[374px]:col-start-2! max-[374px]:row-start-2!';

interface CorrectionPanelProps {
  readonly edition: RaceEditionDto;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

interface RunnerPunchesProps {
  readonly runner: RunnerDto;
  readonly editionSlug: string;
  readonly validLoopCount: number | null;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

interface PunchTimeFieldProps {
  readonly punchId: string;
  readonly finishedAt: string;
  readonly loopIndex: number;
  readonly runner: RunnerDto;
  readonly editionSlug: string;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

function PunchTimeField({
  punchId,
  finishedAt,
  loopIndex,
  runner,
  editionSlug,
  onFailureChange,
}: PunchTimeFieldProps) {
  const { t } = useTranslation();
  const {
    saveCorrection: sendCorrection,
    isSaving,
    isSavingFromEarlierOpening,
  } = useCorrectPunch(punchId);
  const [draft, setDraft] = useState<TimeDraft | null>(null);
  const [sentFinishedAt, setSentFinishedAt] = useState<string | null>(null);
  const timeOfDay = draft?.time ?? formatHourMinute(new Date(finishedAt));
  const seenFinishedAt = selectSeenTime(draft, finishedAt, sentFinishedAt);
  const correctedFinishedAt = buildCorrectedFinishedAt(finishedAt, timeOfDay);

  function saveCorrection(): void {
    onFailureChange(null);
    for (const corrected of listPresent(correctedFinishedAt)) {
      setSentFinishedAt(corrected);
      void sendCorrection({
        editionSlug,
        runnerSlug: runner.slug,
        finishedAt: corrected,
        seenFinishedAt,
      }).then(
        () => {
          setDraft((latest) => keepLaterDraft(latest, timeOfDay, corrected));
          recordAnalyticsEvent('correction_applied', { editionSlug, punchId });
        },
        (error: unknown) => {
          const isRefusedAsChanged = isChangedMeanwhile(error);
          setDraft((latest) => dropDraftMadeOverAnotherTime(latest, isRefusedAsChanged));
          onFailureChange(selectCorrectionError(error, runner.displayName, timeOfDay));
        },
      );
    }
  }

  return (
    <span className={clsx('flex min-w-0 items-center gap-2 short:gap-1', PUNCH_TIME_CELL_CLASS)}>
      <TimeOfDayField
        label={t('admin.corrections.time-label', { loop: loopIndex })}
        value={timeOfDay}
        isDisabled={isSavingFromEarlierOpening}
        onValueChange={(time) => {
          setDraft({ time, seenFinishedAt });
        }}
      />
      <Button
        size="small"
        onClick={saveCorrection}
        disabled={isSaving || correctedFinishedAt === null}
      >
        {t('admin.corrections.correct-action')}
      </Button>
    </span>
  );
}

function RunnerPunches({
  runner,
  editionSlug,
  validLoopCount,
  isOpen,
  onToggle,
  onFailureChange,
}: RunnerPunchesProps) {
  const { t } = useTranslation();
  const punches = useRunnerPunches(editionSlug, runner.slug, isOpen);
  const voidPunch = useVoidPunch();
  const rows = punches.data?.punches ?? [];

  function cancelPunch(punchId: string): void {
    onFailureChange(null);
    void voidPunch.mutateAsync({ punchId, editionSlug, runnerSlug: runner.slug }).then(
      () => {
        recordAnalyticsEvent('correction_applied', { editionSlug, punchId });
      },
      (error: unknown) => {
        onFailureChange(selectPunchError(error, runner.displayName));
      },
    );
  }

  return (
    <li className="flex flex-col gap-2 short:gap-0">
      <Button onClick={onToggle} justify="between">
        <span className="min-w-0 break-words text-left short:leading-tight">
          {runner.displayName}
        </span>
        <span className="shrink-0 font-mono tabular-nums text-ink-3">
          {validLoopCount === null
            ? t('common.empty-value')
            : t('admin.corrections.loop-count', { count: validLoopCount })}
        </span>
      </Button>
      <Show when={isOpen}>
        <ul>
          <Show when={rows.length === 0}>
            <li className="py-1.5 text-ink-3">
              <WhenRead isRead={punches.data !== undefined}>
                {t('admin.corrections.no-punch')}
              </WhenRead>
            </li>
          </Show>
          {rows.map((punch) => (
            <li key={punch.id} className={PUNCH_ROW_CLASS}>
              <span className="font-mono text-[13px] tabular-nums text-ink-3">
                {t('common.loop-short', { loop: punch.loopIndex })}
              </span>
              <Show when={punch.voidedAt === null}>
                <PunchTimeField
                  punchId={punch.id}
                  finishedAt={punch.finishedAt}
                  loopIndex={punch.loopIndex}
                  runner={runner}
                  editionSlug={editionSlug}
                  onFailureChange={onFailureChange}
                />
              </Show>
              <Show when={punch.voidedAt !== null}>
                <span className={clsx('font-mono tabular-nums text-ink-3', PUNCH_TIME_CELL_CLASS)}>
                  {formatHourMinute(new Date(punch.finishedAt))}
                </span>
              </Show>
              <span>
                <Pill tone={selectPunchTone(punch.voidedAt)}>
                  {t(
                    selectLabel(
                      punch.voidedAt === null,
                      'admin.corrections.valid',
                      'admin.corrections.voided',
                    ),
                  )}
                </Pill>
              </span>
              <Show when={punch.voidedAt === null}>
                <Button
                  variant="danger"
                  size="small"
                  onClick={() => {
                    cancelPunch(punch.id);
                  }}
                  disabled={voidPunch.isPending}
                >
                  {t('admin.corrections.void-action')}
                </Button>
              </Show>
              <Show when={punch.voidedAt !== null}>
                <span className="font-mono tabular-nums text-ink-3">{t('common.empty-value')}</span>
              </Show>
            </li>
          ))}
        </ul>
      </Show>
    </li>
  );
}

// @FollowsBlueprint organism-query-owning
export function CorrectionPanel({ edition, onFailureChange }: CorrectionPanelProps) {
  const { t } = useTranslation();
  const roster = useRunnerRoster(edition.slug);
  const events = useLiveEvents(edition.slug);
  const loopFinishes = events.data?.loopFinishes;
  const [openRunnerSlug, setOpenRunnerSlug] = useState<string | null>(null);
  const runners = roster.data?.runners ?? [];

  return (
    <Card label={t('admin.corrections.title')}>
      <CardBody className="gap-3 short:gap-1 short:px-1 short:py-1">
        <Show when={runners.length === 0}>
          <div className="text-ink-3">
            <WhenRead isRead={roster.data !== undefined}>{t('admin.corrections.empty')}</WhenRead>
          </div>
        </Show>
        <Show when={runners.length > 0}>
          <ul
            // eslint-disable-next-line borso/no-vertical-scroll-container -- The runners are the one list of this screen.
            className="m-0 flex min-h-0 list-none flex-col gap-3 short:gap-1 overflow-y-auto p-0"
          >
            {runners.map((runner) => (
              <RunnerPunches
                key={runner.slug}
                runner={runner}
                editionSlug={edition.slug}
                validLoopCount={
                  loopFinishes === undefined
                    ? null
                    : countRunnerLoopFinishes(loopFinishes, runner.slug)
                }
                isOpen={openRunnerSlug === runner.slug}
                onToggle={() => {
                  setOpenRunnerSlug((current) => selectToggledRunner(current, runner.slug));
                }}
                onFailureChange={onFailureChange}
              />
            ))}
          </ul>
        </Show>
      </CardBody>
    </Card>
  );
}
