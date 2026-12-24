import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { FailureNote } from '../atoms/FailureNote';
import { Icon } from '../atoms/Icon';

interface SaveFailureProps {
  readonly failure: unknown;
  readonly onRetry: () => void;
}

// @FollowsBlueprint molecule-presentational
export function SaveFailure({ failure, onRetry }: SaveFailureProps) {
  const { t } = useTranslation();
  if (failure === null) return null;
  return (
    <div className="mb-1.5 flex shrink-0 items-center justify-between gap-x-3 gap-y-1 bg-paper pl-5 sideways:flex-wrap sideways:justify-end sideways:pt-1 lg:mb-2.5">
      <FailureNote failure={failure} />
      <Button variant="strong" onClick={onRetry}>
        <Icon name="retry" />
        {t('common.retry')}
      </Button>
    </div>
  );
}
