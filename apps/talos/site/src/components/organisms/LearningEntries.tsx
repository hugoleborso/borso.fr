import type { NamedPages } from '@domain/markdown-page.core';
import { isProposalPending, type Proposal, type ProposalDecision } from '@domain/proposal.core';
import { type JSX, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollingList } from '../atoms/ScrollingList';
import { LearningRow } from '../molecules/LearningRow';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import {
  useCancelProposalDecision,
  useDecideProposal,
  useProposalsBeingWritten,
} from '../../lib/queries/proposals.queries';
import {
  LEARNING_SHEET_ACTIONS,
  selectDestinationLook,
  selectLearningEffect,
} from './learning-board.core';
import { LearningSheet } from './LearningSheet';
import {
  findProposal,
  PROPOSAL_SHEET_OPEN_ACTION,
  selectReasonText,
  selectStatusLabelKey,
} from './proposal-board.core';

export interface LearningEntriesProps {
  readonly learnings: readonly (Proposal & NamedPages)[];
  readonly today: string;
  readonly onRevoked?: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function LearningEntries({
  learnings,
  today,
  onRevoked,
}: LearningEntriesProps): JSX.Element {
  const { t } = useTranslation();
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const decideProposal = useDecideProposal();
  const cancelDecision = useCancelProposalDecision();
  const slugsBeingWritten = useProposalsBeingWritten();
  const opened = openSlug === null ? null : findProposal(learnings, openSlug);
  const closeSheet = (): void => setOpenSlug(null);
  const decide = (slug: string, decision: ProposalDecision): void => {
    decideProposal.mutate({ slug, decision });
  };
  return (
    <>
      <ScrollingList>
        {learnings.map((learning) => {
          const isDecided = !isProposalPending(learning, today);
          const details = learning.learning ?? { destination: '', diff: '' };
          const effect = selectLearningEffect(details);
          return (
            <LearningRow
              key={learning.slug}
              dateLabel={formatShortDay(learning.createdOn, DISPLAY_LOCALE)}
              destinationLabel={t(selectDestinationLook(details.destination).labelKey)}
              fix={learning.title}
              whatHappened={selectReasonText(learning.why, learning.pageTitles)}
              accessibleName={t('learnings.open', { title: learning.title })}
              {...(isDecided ? { trailing: t(selectStatusLabelKey(learning.status)) } : {})}
              {...(effect === null ? {} : { effect: t(effect.key, { target: effect.target }) })}
              onOpen={() => setOpenSlug(learning.slug)}
              onLongPress={() => {
                openActionSheet({
                  title: learning.title,
                  subject: { kind: 'proposal', slug: learning.slug },
                  actions: [
                    ...(isDecided
                      ? []
                      : LEARNING_SHEET_ACTIONS.map(({ decision, ...action }) => ({
                          ...action,
                          onSelect: () => decide(learning.slug, decision),
                        }))),
                    { ...PROPOSAL_SHEET_OPEN_ACTION, onSelect: () => setOpenSlug(learning.slug) },
                  ],
                });
              }}
            />
          );
        })}
      </ScrollingList>
      {opened === null ? null : (
        <LearningSheet
          learning={opened}
          isUndecided={isProposalPending(opened, today)}
          isWriting={slugsBeingWritten.has(opened.slug)}
          onDecide={(payload) => {
            decideProposal.mutate({ slug: opened.slug, ...payload });
            closeSheet();
          }}
          onRevoke={() => {
            cancelDecision.mutate({ slug: opened.slug });
            closeSheet();
            onRevoked?.();
          }}
          onClose={closeSheet}
        />
      )}
    </>
  );
}
