import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PageTitle } from '../atoms/PageTitle';
import { ScreenFrame } from '../atoms/ScreenFrame';
import { HistoryButton } from '../molecules/HistoryButton';
import { SegmentedFilter } from '../molecules/SegmentedFilter';
import { toIsoDay } from '../../lib/calendar-day.utils';
import { useDrafts } from '../../lib/queries/drafts.queries';
import { useProposals } from '../../lib/queries/proposals.queries';
import { partitionLearnings } from './learning-board.core';
import { LearningHistorySheet } from './LearningHistorySheet';
import { LearningList } from './LearningList';
import { selectReadyDraftsNewestFirst } from './draft-board.core';
import { PendingProposalList } from './PendingProposalList';
import { partitionProposals } from './proposal-board.core';
import { ProposalHistorySheet } from './ProposalHistorySheet';
import { ReadyDraftList } from './ReadyDraftList';

export type ProposalBoardView = 'proposals' | 'learnings' | 'drafts';

const BOARD_VIEWS: readonly ProposalBoardView[] = ['proposals', 'learnings', 'drafts'];

const VIEW_LABEL_KEY = {
  proposals: 'proposals.board.view.proposals',
  learnings: 'proposals.board.view.learnings',
  drafts: 'proposals.board.view.drafts',
} as const;

const VIEW_BODY: Readonly<Record<ProposalBoardView, () => JSX.Element>> = {
  proposals: PendingProposalList,
  learnings: LearningList,
  drafts: ReadyDraftList,
};

function ProposalHistory({ today }: { readonly today: string }): JSX.Element | null {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // eslint-disable-next-line borso/no-default-on-unread-data -- the button of the history is not drawn while it is empty
  const { settled } = partitionProposals(useProposals().data ?? [], today);
  if (settled.length === 0) return null;
  return (
    <>
      <HistoryButton
        label={t('proposals.history', { count: settled.length })}
        count={settled.length}
        onOpen={() => setIsOpen(true)}
      />
      {isOpen ? (
        <ProposalHistorySheet proposals={settled} today={today} onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}

function LearningHistory({ today }: { readonly today: string }): JSX.Element | null {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  // eslint-disable-next-line borso/no-default-on-unread-data -- the button of the history is not drawn while it is empty
  const { decided } = partitionLearnings(useProposals().data ?? [], today);
  if (decided.length === 0) return null;
  return (
    <>
      <HistoryButton
        label={t('learnings.decided', { count: decided.length })}
        count={decided.length}
        onOpen={() => setIsOpen(true)}
      />
      {isOpen ? (
        <LearningHistorySheet learnings={decided} today={today} onClose={() => setIsOpen(false)} />
      ) : null}
    </>
  );
}

function NoHistory(): null {
  return null;
}

const VIEW_HISTORY: Readonly<
  Record<ProposalBoardView, (props: { readonly today: string }) => JSX.Element | null>
> = {
  proposals: ProposalHistory,
  learnings: LearningHistory,
  drafts: NoHistory,
};

export interface ProposalBoardProps {
  readonly initialView?: ProposalBoardView;
}

// @FollowsBlueprint organism-screen-that-cannot-scroll
export function ProposalBoard({ initialView = 'proposals' }: ProposalBoardProps): JSX.Element {
  const { t } = useTranslation();
  const [view, setView] = useState<ProposalBoardView>(initialView);
  const [today] = useState(() => toIsoDay(new Date()));
  const proposals = useProposals();
  const drafts = useDrafts();
  const counts: Readonly<Record<ProposalBoardView, number | undefined>> = {
    proposals:
      proposals.data === undefined
        ? undefined
        : partitionProposals(proposals.data, today).pending.length,
    learnings:
      proposals.data === undefined
        ? undefined
        : partitionLearnings(proposals.data, today).pending.length,
    drafts:
      drafts.data === undefined
        ? undefined
        : selectReadyDraftsNewestFirst(drafts.data.items).length,
  };
  const ViewBody = VIEW_BODY[view];
  const ViewHistory = VIEW_HISTORY[view];
  return (
    <ScreenFrame>
      <PageTitle hasMark trailing={<ViewHistory today={today} />}>
        {t('proposals.board.title')}
      </PageTitle>
      <SegmentedFilter
        label={t('proposals.board.view-label')}
        options={BOARD_VIEWS.map((value) => {
          const count = counts[value];
          const name = t(VIEW_LABEL_KEY[value]);
          return {
            value,
            label: count === undefined ? name : t('proposals.board.view-count', { name, count }),
          };
        })}
        selected={view}
        onSelected={setView}
      />
      <div
        data-proposal-list=""
        className="flex flex-col min-h-0 flex-1 mt-3 pb-3 short:mt-2 short:pb-0"
      >
        <ViewBody />
      </div>
    </ScreenFrame>
  );
}
