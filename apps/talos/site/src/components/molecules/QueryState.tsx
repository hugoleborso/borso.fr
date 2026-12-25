import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { composeClassName } from '../atoms/class-name.utils';
import { Notice } from '../atoms/Notice';
import { Spinner } from '../atoms/Spinner';

const LAYOUT_CLASS_NAME = {
  stacked: 'flex-col items-start',
  row: 'flex-wrap items-center',
  'row-when-short': 'flex-col items-start short:flex-row short:flex-wrap short:items-center',
} as const;

export interface QueryStateProps {
  readonly layout?: keyof typeof LAYOUT_CLASS_NAME;
  readonly isPending: boolean;
  readonly onRetry: () => void;
}

// @FollowsBlueprint molecule-presentational
export function QueryState({
  layout = 'row-when-short',
  isPending,
  onRetry,
}: QueryStateProps): JSX.Element {
  const { t } = useTranslation();
  return isPending ? (
    <div className="py-6 flex justify-center">
      <Spinner label={t('common.loading')} />
    </div>
  ) : (
    <div data-load-failed="" className={composeClassName('flex gap-2', LAYOUT_CLASS_NAME[layout])}>
      <Notice tone="danger">{t('common.error')}</Notice>
      <Button size="sm" onClick={onRetry}>
        {t('common.retry')}
      </Button>
    </div>
  );
}
