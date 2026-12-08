import type { JSX } from 'react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { isDecisionRevocable, type ProposalDecision } from '@domain/proposal.core';
import { DecidedProposalRow } from '../molecules/DecidedProposalRow';
import { FoldedSection } from '../molecules/FoldedSection';
import { ProposalSwipeCard } from '../molecules/ProposalSwipeCard';
import { QueryState } from '../molecules/QueryState';
import { RevokeDecisionButton } from '../molecules/RevokeDecisionButton';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { toIsoDay } from '../../lib/calendar-day.utils';
import {
  useCancelProposalDecision,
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
  selectStatusLabelKey,
  selectStatusTone,
} from './proposal-board.core';

// @FollowsBlueprint organism-mutation-panel
export function PendingProposalList(): JSX.Element {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const proposals = useProposals();
  const decideProposal = useDecideProposal();
  const cancelDecision = useCancelProposalDecision();
  const [today] = useState(() => toIsoDay(new Date()));
  if (proposals.data === undefined) {
    return <QueryState isPending={proposals.isPending} onRetry={() => void proposals.refetch()} />;
  }
  const { pending, expired, decided } = partitionProposals(proposals.data, today);
  const isWriting = decideProposal.isPending || cancelDecision.isPending;
  const isDecisionWriting = (slug: string): boolean =>
    (decideProposal.isPending && decideProposal.variables.slug === slug) ||
    (cancelDecision.isPending && cancelDecision.variables.slug === slug);
  const openProposal = (slug: string): void => {
    void navigate(`${PROPOSALS_PATH}/${slug}`);
  };
  const decide = (slug: string, decision: ProposalDecision): void => {
    decideProposal.mutate({ slug, decision });
  };
  return (
    <div className="flex flex-col gap-3">
      {pending.length === 0 ? (
        <p className="m-0 py-2 text-body-sm text-ink-muted">{t('proposals.board.empty')}</p>
      ) : (
        <>
          <ul className="flex flex-col gap-3 m-0 p-0 list-none">
            {pending.map((proposal) => {
              const { hasChoices, nameKey } = selectProposalCardIntent(proposal.options);
              const category = t(selectProposalLabelKey(proposal.slug, proposal.category));
              return (
                <ProposalSwipeCard
                  key={proposal.slug}
                  labelLine={
                    hasChoices
                      ? t('proposals.board.label-with-choices', {
                          label: category,
                          count: proposal.options.length,
                        })
                      : category
                  }
                  title={proposal.title}
                  reason={selectReasonText(proposal.why)}
                  hasChoices={hasChoices}
                  accessibleName={t(nameKey, { title: proposal.title })}
                  refuseLabel={t('proposals.refuse')}
                  isWriting={isDecisionWriting(proposal.slug)}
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
              );
            })}
          </ul>
          <p className="m-0 text-center text-caption text-ink-muted">{t('proposals.board.hint')}</p>
        </>
      )}
      {expired.length === 0 ? null : (
        <FoldedSection label={t('proposals.expired', { count: expired.length })}>
          {expired.map((proposal) => (
            <DecidedProposalRow
              key={proposal.slug}
              title={proposal.title}
              statusLabel={t('proposals.status.expired')}
              statusTone="outline"
              decisions={proposal.decisions}
            />
          ))}
        </FoldedSection>
      )}
      {decided.length === 0 ? null : (
        <FoldedSection label={t('proposals.history', { count: decided.length })}>
          {decided.map((proposal) => {
            const isRevocable = isDecisionRevocable(proposal.status);
            return (
              <DecidedProposalRow
                key={proposal.slug}
                title={proposal.title}
                statusLabel={t(selectStatusLabelKey(proposal.status))}
                statusTone={selectStatusTone(proposal.status)}
                decisions={proposal.decisions}
                action={
                  isRevocable ? (
                    <RevokeDecisionButton
                      label={t('proposals.revoke')}
                      isDisabled={isWriting}
                      onRevoke={() => cancelDecision.mutate({ slug: proposal.slug })}
                    />
                  ) : undefined
                }
              />
            );
          })}
        </FoldedSection>
      )}
    </div>
  );
}
