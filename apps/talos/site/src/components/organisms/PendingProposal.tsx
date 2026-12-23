import type { NamedPages } from '@domain/markdown-page.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { MarkdownContent } from '../atoms/MarkdownContent';
import type { ContentTab } from '../molecules/ContentTabs';
import { LongText } from '../molecules/LongText';
import { ProposalCard } from '../molecules/ProposalCard';
import { openActionSheet } from '../../lib/action-sheet.hook';
import { DISPLAY_LOCALE, formatShortDay } from '../../lib/calendar-day.utils';
import { renderMarkdownToSafeHtml } from '../../lib/markdown.utils';
import { ProposalDecisionForm } from './ProposalDecisionForm';
import {
  type DecisionPayload,
  PROPOSAL_SHEET_ACTION,
  selectCategoryLabelKey,
  selectPriorityLabelKey,
  selectPriorityTone,
  selectSheetDecisions,
} from './proposal-board.core';

export interface PendingProposalShape extends NamedPages {
  readonly slug: string;
  readonly title: string;
  readonly category: string;
  readonly priority: string;
  readonly createdOn: string;
  readonly expiresOn?: string;
  readonly why: string;
  readonly draft: string;
  readonly options: readonly string[];
}

export interface PendingProposalProps {
  readonly proposal: PendingProposalShape;
  readonly isWriting: boolean;
  readonly startsCommenting: boolean;
  readonly onDecide: (payload: DecisionPayload) => void;
}

// @FollowsBlueprint organism-presentational
export function PendingProposal({
  proposal,
  isWriting,
  startsCommenting,
  onDecide,
}: PendingProposalProps): JSX.Element {
  const { t } = useTranslation();
  const whyTab: ContentTab = {
    value: 'why',
    label: t('proposals.why'),
    content: (
      <LongText title={t('proposals.why')}>
        <div className="text-body-sm [&_p]:my-0 [&_p+p]:mt-2">
          <MarkdownContent html={renderMarkdownToSafeHtml(proposal.why, proposal.pageTitles)} />
        </div>
      </LongText>
    ),
  };
  const draftTab: ContentTab = {
    value: 'draft',
    label: t('proposals.draft'),
    content: (
      <LongText title={t('proposals.draft')} frame="sunk">
        <pre className="m-0 font-mono text-mono text-ink whitespace-pre-wrap wrap-anywhere">
          {proposal.draft}
        </pre>
      </LongText>
    ),
  };
  const tabs = proposal.draft === '' ? [whyTab] : [whyTab, draftTab];
  return (
    <ProposalCard
      title={proposal.title}
      categoryLabel={t(selectCategoryLabelKey(proposal.category))}
      priorityLabel={t(selectPriorityLabelKey(proposal.priority))}
      priorityTone={selectPriorityTone(proposal.priority)}
      dateLabel={
        proposal.expiresOn === undefined
          ? t('proposals.created', { date: formatShortDay(proposal.createdOn, DISPLAY_LOCALE) })
          : t('proposals.expires', { date: formatShortDay(proposal.expiresOn, DISPLAY_LOCALE) })
      }
      onLongPress={() => {
        openActionSheet({
          title: proposal.title,
          subject: { kind: 'proposal', slug: proposal.slug },
          actions: selectSheetDecisions(proposal.options).map((decision) => ({
            ...PROPOSAL_SHEET_ACTION[decision],
            onSelect: () => {
              onDecide({ decision });
            },
          })),
        });
      }}
    >
      <ProposalDecisionForm
        slug={proposal.slug}
        tabs={tabs}
        options={proposal.options}
        pageTitles={proposal.pageTitles}
        isPending={isWriting}
        startsCommenting={startsCommenting}
        onDecided={onDecide}
      />
    </ProposalCard>
  );
}
