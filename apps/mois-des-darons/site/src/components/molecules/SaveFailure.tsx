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
    <div className="@container mb-1.5 shrink-0 sideways:mx-2.5 lg:mb-2.5">
      <div className="flex items-center justify-between gap-3 bg-paper pl-5 sideways:pl-2.5">
        <FailureNote failure={failure} />
        <Button variant="strong" onClick={onRetry}>
          <Icon name="retry" />
          <span className="@max-[22rem]:sr-only">{t('common.retry')}</span>
        </Button>
      </div>
    </div>
  );
}
