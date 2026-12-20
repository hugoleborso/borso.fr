import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Icon } from '../atoms/Icon';
import { useToday } from '../../lib/queries/today.queries';
import { LEARNINGS_PATH } from './learning-board.core';

// @FollowsBlueprint organism-query-owning
export function PendingLearningsLink(): JSX.Element | null {
  const { t } = useTranslation();
  const today = useToday();
  const count = today.data?.pendingLearningCount ?? 0;
  if (count === 0) return null;
  return (
    <Link
      to={LEARNINGS_PATH}
      className="flex items-center gap-2.5 min-h-11 px-3 rounded-md border border-line bg-surface text-body-sm font-semibold text-ink no-underline"
    >
      <span aria-hidden="true" className="inline-block shrink-0 size-2.5 rounded-full bg-bronze" />
      {t('learnings.home', { count })}
      <Icon name="chevron" size={16} className="ml-auto text-ink-muted" />
    </Link>
  );
}
