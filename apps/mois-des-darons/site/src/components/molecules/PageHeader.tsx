import { clsx } from 'clsx';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../atoms/Button';
import { Icon } from '../atoms/Icon';

const LOOK_BY_TITLE = {
  screen: {
    header:
      'pt-[calc(1.5rem-var(--shell-shortage)*0.1)] pb-[calc(1.5625rem-var(--shell-shortage)*0.11)] lg:pb-5',
    title:
      'text-[length:calc(3.125rem-var(--shell-shortage)*0.1)] leading-[1.1] uppercase lg:text-6xl lg:leading-[1.1]',
  },
  record: {
    header: 'min-h-14 py-1 lg:pt-4 lg:pb-3',
    title: 'text-2xl leading-tight wrap-break-word lg:text-4xl',
  },
} as const;

interface PageHeaderProps {
  readonly title: string;
  readonly author?: string;
  readonly children?: ReactNode;
  readonly onBack?: () => void;
}

// @FollowsBlueprint molecule-presentational
export function PageHeader({ title, author, children, onBack }: PageHeaderProps) {
  const { t } = useTranslation();
  const look = LOOK_BY_TITLE[author === undefined ? 'screen' : 'record'];
  return (
    <header className={clsx('flex items-center gap-2 px-5 lg:px-0', look.header)}>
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
      <div className="min-w-0 flex-1">
        <h1 className={clsx('font-display', look.title)}>{title}</h1>
        {author === undefined ? null : (
          <p className="text-[0.8125rem] leading-tight font-medium text-ink-soft">{author}</p>
        )}
      </div>
      {children}
    </header>
  );
}
