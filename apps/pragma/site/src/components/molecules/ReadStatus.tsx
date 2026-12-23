import type { JSX, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReadOutcome } from '../../lib/read-outcome.utils';
import { HintText } from '../atoms/HintText';

export interface ReadStatusProps {
  readonly outcome: ReadOutcome;
  readonly children?: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function ReadStatus({ outcome, children }: ReadStatusProps): JSX.Element {
  const { t } = useTranslation();
  const contentByOutcome = {
    loading: <HintText tone="muted">{t('common.loading')}</HintText>,
    unread: (
      <HintText tone="danger" role="alert">
        {t('common.readFailed')}
      </HintText>
    ),
    read: children,
  } as const satisfies Record<ReadOutcome, ReactNode>;
  return <>{contentByOutcome[outcome]}</>;
}
