import { WaitOfRow } from '@borso/shared/query-cache/row-mutation';
import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import type { ProposalDecision } from '@domain/proposal.core';
import { ScrollingList } from '../atoms/ScrollingList';
import { ProposalSwipeCard } from '../molecules/ProposalSwipeCard';
import { QueryState } from '../molecules/QueryState';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { toIsoDay } from '../../lib/calendar-day.utils';
import {
  sendsOfDecisions,
  useDecideProposal,
  useProposals,
} from '../../lib/queries/proposals.queries';
import {
  partitionProposals,
  PROPOSAL_SHEET_ACTION,
  PROPOSAL_SHEET_OPEN_ACTION,
  PROPOSALS_PATH,
  selectProposalCardIntent,
  selectProposalLabelKey,
  selectReasonText,
  selectSheetDecisions,
} from './proposal-board.core';

// @FollowsBlueprint organism-mutation-panel
export function PendingProposalList(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const proposals = useProposals();
  const decideProposal = useDecideProposal();
  const [today] = useState(() => toIsoDay(new Date()));
  if (proposals.data === undefined) {
    return <QueryState isPending={proposals.isPending} onRetry={() => void proposals.refetch()} />;
  }
  const { pending } = partitionProposals(proposals.data, today);
  const openProposal = (slug: string): void => {
    void navigate(`${PROPOSALS_PATH}/${slug}`);
  };
  const decide = (slug: string, decision: ProposalDecision): void => {
    decideProposal.mutate({ slug, decision });
  };
  return (
    <div className="flex flex-col gap-3 min-h-0">
      {pending.length === 0 ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('proposals.board.empty')}</p>
      ) : (
        <>
          <ScrollingList className="flex flex-col gap-3 *:shrink-0">
            {pending.map((proposal) => {
              const { hasChoices, nameKey } = selectProposalCardIntent(proposal.options);
              const category = t(selectProposalLabelKey(proposal.slug, proposal.category));
              return (
                <WaitOfRow
                  key={proposal.slug}
                  sends={sendsOfDecisions}
                  row={{ slug: proposal.slug }}
                >
                  {(isWriting) => (
                    <ProposalSwipeCard
                      labelLine={
                        hasChoices
                          ? t('proposals.board.label-with-choices', {
                              label: category,
                              count: proposal.options.length,
                            })
                          : category
                      }
                      title={proposal.title}
                      reason={selectReasonText(proposal.why, proposal.pageTitles)}
                      hasChoices={hasChoices}
                      accessibleName={t(nameKey, { title: proposal.title })}
                      refuseLabel={t('proposals.refuse')}
                      isWriting={isWriting}
                      onTap={() => {
                        if (hasChoices) openProposal(proposal.slug);
                        else decide(proposal.slug, 'acceptee');
                      }}
                      onSwipeLeft={() => decide(proposal.slug, 'refusee')}
                      onLongPress={() => {
                        openActionSheet({
                          title: proposal.title,
                          subject: { kind: 'proposal', slug: proposal.slug },
                          actions: [
                            ...selectSheetDecisions(proposal.options).map((decision) => ({
                              ...PROPOSAL_SHEET_ACTION[decision],
                              onSelect: () => decide(proposal.slug, decision),
                            })),
                            {
                              ...PROPOSAL_SHEET_OPEN_ACTION,
                              onSelect: () => openProposal(proposal.slug),
                            },
                          ],
                        });
                      }}
                    />
                  )}
                </WaitOfRow>
              );
            })}
          </ScrollingList>
          <p className="m-0 text-center text-caption text-ink-muted">{t('proposals.board.hint')}</p>
        </>
      )}
    </div>
  );
}
