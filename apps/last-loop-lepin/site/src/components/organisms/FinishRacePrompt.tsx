import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listWhen } from '../../lib/optional.utils';
import { useTransitionEditionStatus } from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { ErrorText } from '../atoms/ErrorText';
import { Show } from '../atoms/Show';
import { type AdminErrorMessage, selectEditionWriteError } from './admin-errors.core';

interface FinishRacePromptProps {
  readonly edition: RaceEditionDto;
  readonly totalRunners: number;
  readonly failure: AdminErrorMessage | null;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

// @FollowsBlueprint organism-mutation-panel
export function FinishRacePrompt({
  edition,
  totalRunners,
  failure,
  onFailureChange,
}: FinishRacePromptProps) {
  const { t } = useTranslation();
  const transition = useTransitionEditionStatus((error) => {
    onFailureChange(selectEditionWriteError(error));
  });

  function finishRace(): void {
    const isConfirmed = globalThis.confirm(t('admin.finish.confirm', { runners: totalRunners }));
    onFailureChange(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      transition.mutate({ slug, status: 'finished' });
    }
  }

  return (
    <div className="flex shrink-0 items-center justify-between gap-3 border-2 px-3 py-0.5 short:border-y-0 short:py-0 border-ink bg-banner-warn text-ink">
      <div className="flex flex-col gap-0.5 text-[13px]">
        <p className="m-0 leading-tight">
          <strong>{t('admin.finish.title')}</strong>{' '}
          <small className="whitespace-nowrap text-[11px] text-ink-3">
            {t('admin.finish.out-count', { runners: totalRunners })}
          </small>
        </p>
        <Show when={failure !== null}>
          <ErrorText>{t(failure?.key ?? 'common.error-detail', failure?.parameters)}</ErrorText>
        </Show>
      </div>
      <div className="shrink-0 whitespace-nowrap">
        <Button variant="primary" size="small" onClick={finishRace} disabled={transition.isPending}>
          {t(selectLabel(transition.isPending, 'admin.finish.pending', 'admin.finish.action'))}
        </Button>
      </div>
    </div>
  );
}
