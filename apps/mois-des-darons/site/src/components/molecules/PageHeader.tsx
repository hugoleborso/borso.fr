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
    <header className="flex items-center gap-2 px-5 pt-[calc(1.5rem-var(--shell-shortage)*0.1)] pb-[calc(1.5625rem-var(--shell-shortage)*0.11)] lg:px-0 lg:pb-5">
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
      <h1 className="min-w-0 flex-1 font-display text-[length:calc(3.125rem-var(--shell-shortage)*0.1)] leading-[1.1] uppercase lg:text-6xl lg:leading-[1.1]">
        {title}
      </h1>
      {children}
    </header>
  );
}
