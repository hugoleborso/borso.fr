import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { KindDot } from '../atoms/KindDot';
import { useToday } from '../../lib/queries/today.queries';
import { LEARNINGS_PATH } from './learning-board.core';

// @FollowsBlueprint organism-query-owning
export function PendingLearningsLink(): JSX.Element | null {
  const { t } = useTranslation();
  const today = useToday();
  // eslint-disable-next-line borso/no-default-on-unread-data -- the link is not drawn at zero
  const count = today.data?.pendingLearningCount ?? 0;
  if (count === 0) return null;
  return (
    <Link
      to={LEARNINGS_PATH}
      className="flex items-center gap-2.5 min-h-11 px-3 rounded-md border border-line bg-surface text-body-sm font-semibold text-ink no-underline"
    >
      <KindDot colorVariable="--color-meander-now" />
      {t('learnings.home', { count })}
      <Icon name="chevron" size={16} className="ml-auto text-ink-muted" />
    </Link>
  );
}
