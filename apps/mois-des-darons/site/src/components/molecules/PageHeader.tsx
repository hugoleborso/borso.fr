import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

interface PageHeaderProps {
  readonly title: string;
  readonly children?: ReactNode;
  readonly onBack?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function PageHeader({ title, children, onBack }: PageHeaderProps) {
  const { t } = useTranslation();
  return (
    <header className="flex items-center gap-2 px-5 pt-6 pb-6.25 lg:px-0 lg:pb-5">
      {onBack === undefined ? null : (
        <span className="-ml-3">
          <Button
            variant="bare"
            size="icon"
            aria-label={t('common.back')}
            title={t('common.back')}
            onClick={onBack}
          >
            <Icon name="back" className="size-8" />
          </Button>
        </span>
      )}
      <h1 className="min-w-0 flex-1 font-display text-[3.125rem] leading-[1.1] uppercase lg:text-6xl lg:leading-[1.1]">
        {title}
      </h1>
      {children}
    </header>
  );
}
