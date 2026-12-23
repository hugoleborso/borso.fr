import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QueryState } from '../molecules/QueryState';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useProposals } from '../../lib/queries/proposals.queries';
import { partitionLearnings } from './learning-board.core';
import { LearningEntries } from './LearningEntries';

// @FollowsBlueprint organism-query-owning
export function LearningList(): JSX.Element {
  const { t } = useTranslation();
  const [today] = useState(() => toIsoDay(new Date()));
  const proposals = useProposals();
  if (proposals.data === undefined) {
    return <QueryState isPending={proposals.isPending} onRetry={() => void proposals.refetch()} />;
  }
  const { pending } = partitionLearnings(proposals.data, today);
  if (pending.length === 0) {
    return <p className="m-0 py-2 text-body-sm text-ink-muted">{t('learnings.empty')}</p>;
  }
  return <LearningEntries learnings={pending} today={today} />;
}
