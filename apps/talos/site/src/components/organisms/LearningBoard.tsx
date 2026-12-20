import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageTitle } from '../atoms/PageTitle';
import { LearningRow } from '../molecules/LearningRow';
import { QueryState } from '../molecules/QueryState';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { DISPLAY_LOCALE, formatShortDay, toIsoDay } from '../../lib/calendar-day.utils';
import {
  useCancelProposalDecision,
  useDecideProposal,
  useProposals,
} from '../../lib/queries/proposals.queries';
import { partitionLearnings, selectDestinationLook } from './learning-board.core';
import { LearningSheet } from './LearningSheet';
import { findProposal, selectReasonText, selectStatusLabelKey } from './proposal-board.core';

type LearningView = 'pending' | 'decided';

const LEARNING_VIEWS: readonly LearningView[] = ['pending', 'decided'];

const VIEW_LABEL_KEY = {
  pending: 'learnings.view.pending',
  decided: 'learnings.view.decided',
} as const;

const EMPTY_LABEL_KEY = {
  pending: 'learnings.empty',
  decided: 'learnings.decided-empty',
} as const;

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function LearningBoard(): JSX.Element {
  const { t } = useTranslation();
  const [view, setView] = useState<LearningView>('pending');
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [today] = useState(() => toIsoDay(new Date()));
  const proposals = useProposals();
  const decideProposal = useDecideProposal();
  const cancelDecision = useCancelProposalDecision();
  const parts = partitionLearnings(proposals.data ?? [], today);
  const shown = parts[view];
  const isDecidedView = view === 'decided';
  const opened = openSlug === null ? null : findProposal(proposals.data ?? [], openSlug);
  const isWriting = decideProposal.isPending || cancelDecision.isPending;
  const closeSheet = (): void => setOpenSlug(null);
  return (
    <div className="flex flex-col h-[calc(100svh-5rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))]">
      <PageTitle hasMark>{t('learnings.title')}</PageTitle>
      <SegmentedFilter
        label={t('learnings.view-label')}
        options={LEARNING_VIEWS.map((value) => {
          const name = t(VIEW_LABEL_KEY[value]);
          return {
            value,
            label:
              proposals.data === undefined
                ? name
                : t('learnings.view-count', { name, count: parts[value].length }),
          };
        })}
        selected={view}
        onSelected={setView}
      />
      <div
        data-learning-list=""
        className="flex flex-col min-h-0 flex-1 mt-3 pb-20 overflow-y-auto overscroll-contain"
      >
        {proposals.data === undefined ? (
          <QueryState isPending={proposals.isPending} onRetry={() => void proposals.refetch()} />
        ) : shown.length === 0 ? (
          <p className="m-0 py-2 text-body-sm text-ink-muted">{t(EMPTY_LABEL_KEY[view])}</p>
        ) : (
          <ul className="m-0 p-0 list-none">
            {shown.map((learning) => {
              const look = selectDestinationLook(learning.learning?.destination ?? '');
              return (
                <LearningRow
                  key={learning.slug}
                  dateLabel={formatShortDay(learning.createdOn, DISPLAY_LOCALE)}
                  destinationLabel={t(look.labelKey)}
                  colorVariable={look.colorVariable}
                  fix={learning.title}
                  whatHappened={selectReasonText(learning.why)}
                  accessibleName={t('learnings.open', { title: learning.title })}
                  {...(isDecidedView ? { trailing: t(selectStatusLabelKey(learning.status)) } : {})}
                  onOpen={() => setOpenSlug(learning.slug)}
                />
              );
            })}
          </ul>
        )}
      </div>
      {opened === null ? null : (
        <LearningSheet
          learning={opened}
          isPending={parts.pending.includes(opened)}
          isWriting={isWriting}
          onDecide={(payload) => {
            decideProposal.mutate({ slug: opened.slug, ...payload });
            closeSheet();
          }}
          onRevoke={() => {
            cancelDecision.mutate({ slug: opened.slug });
            closeSheet();
          }}
          onClose={closeSheet}
        />
      )}
    </div>
  );
}
