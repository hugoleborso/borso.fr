import { useState } from 'react';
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
}

// @FollowsBlueprint organism-mutation-panel
export function FinishRacePrompt({ edition, totalRunners }: FinishRacePromptProps) {
  const { t } = useTranslation();
  const [failure, setFailure] = useState<AdminErrorMessage | null>(null);
  const transition = useTransitionEditionStatus();

  function finishRace(): void {
    const isConfirmed = globalThis.confirm(t('admin.finish.confirm', { runners: totalRunners }));
    setFailure(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      transition.mutate(
        { slug, status: 'finished' },
        {
          onError: (error: unknown) => {
            setFailure(selectEditionWriteError(error));
          },
        },
      );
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
