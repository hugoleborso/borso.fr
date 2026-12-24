/** @Feature shell */

import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';
import { EmptyState } from '../molecules/EmptyState';

interface LoadFailureProps {
  readonly onRetry: () => void;
}

// @FollowsBlueprint organism-presentational
export function LoadFailure({ onRetry }: LoadFailureProps) {
  const { t } = useTranslation();
  return (
    <EmptyState icon="retry" title={t('load-failure')}>
      <Button variant="strong" onClick={onRetry}>
        <Icon name="retry" />
        {t('common.retry')}
      </Button>
    </EmptyState>
  );
}
