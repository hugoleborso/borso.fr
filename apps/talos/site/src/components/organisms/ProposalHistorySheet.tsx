import { WaitOfRow } from '@borso/shared/query-cache/row-mutation';
import { isDecisionRevocable, type Proposal } from '@domain/proposal.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { ScrollingList } from '../atoms/ScrollingList';
import { DecidedProposalRow } from '../molecules/DecidedProposalRow';
import { RevokeDecisionButton } from '../molecules/RevokeDecisionButton';
import { sendsOfProposals, useCancelProposalDecision } from '../../lib/queries/proposals.queries';
import {
  selectProposalStatus,
  selectStatusLabelKey,
  selectStatusTone,
} from './proposal-board.core';

export interface ProposalHistorySheetProps {
  readonly proposals: readonly Proposal[];
  readonly today: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-mutation-panel
export function ProposalHistorySheet({
  proposals,
  today,
  onClose,
}: ProposalHistorySheetProps): JSX.Element {
  const { t } = useTranslation();
  const cancelDecision = useCancelProposalDecision();
  return (
    <BottomSheet
      title={t('proposals.history', { count: proposals.length })}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      <ScrollingList>
        {proposals.map((proposal) => {
          const status = selectProposalStatus(proposal, today);
          const isRevocable = isDecisionRevocable(status);
          return (
            <DecidedProposalRow
              key={proposal.slug}
              title={proposal.title}
              statusLabel={t(selectStatusLabelKey(status))}
              statusTone={selectStatusTone(status)}
              decisions={proposal.decisions}
              action={
                isRevocable ? (
                  <WaitOfRow sends={sendsOfProposals} row={{ slug: proposal.slug }}>
                    {(isWriting) => (
                      <RevokeDecisionButton
                        label={t('proposals.revoke')}
                        isDisabled={isWriting}
                        onRevoke={() => {
                          cancelDecision.mutate({ slug: proposal.slug });
                          onClose();
                        }}
                      />
                    )}
                  </WaitOfRow>
                ) : undefined
              }
            />
          );
        })}
      </ScrollingList>
    </BottomSheet>
  );
}
