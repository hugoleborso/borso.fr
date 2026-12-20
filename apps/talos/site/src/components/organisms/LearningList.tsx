import type { ProposalDecision } from '@domain/proposal.core';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FoldedSection } from '../molecules/FoldedSection';
import { LearningRow } from '../molecules/LearningRow';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { DISPLAY_LOCALE, formatShortDay, toIsoDay } from '../../lib/calendar-day.utils';
import {
  useCancelProposalDecision,
  useDecideProposal,
  useProposals,
} from '../../lib/queries/proposals.queries';
import {
  LEARNING_SHEET_ACTIONS,
  partitionLearnings,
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

// @FollowsBlueprint organism-mutation-panel
export function LearningList(): JSX.Element {
  const { t } = useTranslation();
  const [openSlug, setOpenSlug] = useState<string | null>(null);
  const [today] = useState(() => toIsoDay(new Date()));
  const proposals = useProposals();
  const decideProposal = useDecideProposal();
  const cancelDecision = useCancelProposalDecision();
  if (proposals.data === undefined) {
    return <QueryState isPending={proposals.isPending} onRetry={() => void proposals.refetch()} />;
  }
  const { pending, decided } = partitionLearnings(proposals.data, today);
  const opened = openSlug === null ? null : findProposal(proposals.data, openSlug);
  const isWriting = decideProposal.isPending || cancelDecision.isPending;
  const closeSheet = (): void => setOpenSlug(null);
  const decide = (slug: string, decision: ProposalDecision): void => {
    decideProposal.mutate({ slug, decision });
  };
  const renderRow = (learning: (typeof pending)[number], isDecided: boolean): JSX.Element => {
    const details = learning.learning ?? { destination: '', diff: '' };
    const look = selectDestinationLook(details.destination);
    const effect = selectLearningEffect(details);
    return (
      <LearningRow
        key={learning.slug}
        dateLabel={formatShortDay(learning.createdOn, DISPLAY_LOCALE)}
        destinationLabel={t(look.labelKey)}
        colorVariable={look.colorVariable}
        fix={learning.title}
        whatHappened={selectReasonText(learning.why)}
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
  };
  return (
    <div className="flex flex-col gap-3">
      {pending.length === 0 ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('learnings.empty')}</p>
      ) : (
        <ul className="m-0 p-0 list-none">
          {pending.map((learning) => renderRow(learning, false))}
        </ul>
      )}
      {decided.length === 0 ? null : (
        <FoldedSection label={t('learnings.decided', { count: decided.length })}>
          {decided.map((learning) => renderRow(learning, true))}
        </FoldedSection>
      )}
      {opened === null ? null : (
        <LearningSheet
          learning={opened}
          isUndecided={pending.includes(opened)}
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
