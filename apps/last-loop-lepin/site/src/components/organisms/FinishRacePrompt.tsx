import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import { useTranslation } from 'react-i18next';
import { selectLabel } from '../../lib/label.utils';
import { listWhen } from '../../lib/optional.utils';
import { useTransitionEditionStatus } from '../../lib/queries/editions';
import type { RaceEditionDto } from '../../lib/race.types';
import { Button } from '../atoms/Button';
import { type AdminErrorMessage, selectEditionWriteError } from './admin-errors.core';

interface FinishRacePromptProps {
  readonly edition: RaceEditionDto;
  readonly totalRunners: number;
  readonly onFailureChange: (failure: AdminErrorMessage | null) => void;
}

// @FollowsBlueprint organism-mutation-panel
export function FinishRacePrompt({
  edition,
  totalRunners,
  onFailureChange,
}: FinishRacePromptProps) {
  const { t } = useTranslation();
  const transition = useTransitionEditionStatus((error) => {
    onFailureChange(selectEditionWriteError(error));
  });

  const isFinishing = useIsSending(transition.sends, { slug: edition.slug });

  function finishRace(): void {
    const isConfirmed = globalThis.confirm(t('admin.finish.confirm', { runners: totalRunners }));
    onFailureChange(null);
    for (const slug of listWhen(isConfirmed, edition.slug)) {
      transition.mutate({ slug, status: 'finished' });
    }
  }

  return (
    <div className="flex shrink-0 items-center gap-x-3 border-2 border-ink bg-banner-warn px-3 py-0.5 text-ink short:-my-0.5 short:py-0 short:pr-0">
      <p className="m-0 min-w-0 flex-1 py-0.5 text-[13px] leading-tight">
        <strong>{t('admin.finish.title')}</strong>{' '}
        <small className="whitespace-nowrap text-[11px] text-ink-3">
          {t('admin.finish.out-count', { runners: totalRunners })}
        </small>
      </p>
      <div className="flex shrink-0 whitespace-nowrap short:-my-0.5 short:-mr-0.5 short:self-stretch">
        <Button variant="primary" size="small" onClick={finishRace} disabled={isFinishing}>
          {t(selectLabel(isFinishing, 'admin.finish.pending', 'admin.finish.action'))}
        </Button>
      </div>
    </div>
  );
}
