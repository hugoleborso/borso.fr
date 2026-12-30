import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Show } from '../atoms/Show';

interface WhenReadProps {
  readonly isRead: boolean;
  readonly children: ReactNode;
}

// @FollowsBlueprint branchless-render
export function WhenRead({ isRead, children }: WhenReadProps) {
  const { t } = useTranslation();
  return (
    <>
      <Show when={isRead}>{children}</Show>
      <Show when={!isRead}>
        <p className="m-0 text-ink-3 group-has-[[data-first-read-failed]]/app:hidden">
          {t('common.loading')}
        </p>
      </Show>
    </>
  );
}
