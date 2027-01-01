import type { NamedPages } from '@domain/markdown-page.core';
import { isDecisionRevocable, type Proposal } from '@domain/proposal.core';
import { useIsSending } from '@borso/shared/query-cache/row-mutation';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { sendsOfProposals } from '../../lib/queries/proposals.queries';
import { BottomSheet } from '../atoms/BottomSheet';
import { Chip } from '../atoms/Chip';
import { Icon } from '../atoms/Icon';
import { LearningDiff } from '../atoms/LearningDiff';
import { type ContentTab, ContentTabs } from '../molecules/ContentTabs';
import { LongText } from '../molecules/LongText';
import { RevokeDecisionButton } from '../molecules/RevokeDecisionButton';
import { selectDestinationLook } from './learning-board.core';
import {
  type DecisionPayload,
  selectReasonText,
  selectStatusLabelKey,
  selectStatusTone,
} from './proposal-board.core';
import { ProposalDecisionForm } from './ProposalDecisionForm';

export interface LearningSheetProps {
  readonly learning: Proposal & NamedPages;
  readonly isUndecided: boolean;
  readonly onDecide: (payload: DecisionPayload) => void;
  readonly onRevoke: () => void;
  readonly onClose: () => void;
}

const NO_OPTIONS: readonly string[] = [];

// @FollowsBlueprint organism-mutation-panel
export function LearningSheet({
  learning,
  isUndecided,
  onDecide,
  onRevoke,
  onClose,
}: LearningSheetProps): JSX.Element {
  const { t } = useTranslation();
  const isWriting = useIsSending(sendsOfProposals, { slug: learning.slug });
  const details = learning.learning ?? { destination: '', branch: '', commit: '', diff: '' };
  const look = selectDestinationLook(details.destination);
  const isRevocable = isDecisionRevocable(learning.status);
  const hasBranch = details.branch !== '';
  const tabs: readonly ContentTab[] = [
    {
      value: 'fix',
      label: t('learnings.fix'),
      content: (
        <>
          <h3 className="m-0 -mb-2 text-label text-ink-muted">{t('learnings.what-happened')}</h3>
          <LongText title={t('learnings.what-happened')}>
            <p className="m-0 text-body-sm in-data-text-viewer:text-reading text-ink">
              {selectReasonText(learning.why, learning.pageTitles)}
            </p>
          </LongText>
          {isUndecided ? (
            <div className="flex flex-col gap-1.5 shrink-0 p-3 rounded-md border border-line text-body-sm">
              <p className="flex gap-2 m-0 text-ink">
                <Icon name="check" size={16} className="shrink-0 mt-0.5" />
                {t('learnings.next.accept')}
              </p>
              <p className="flex gap-2 m-0 text-ink-soft">
                <Icon name="close" size={16} className="shrink-0 mt-0.5" />
                {t('learnings.next.refuse')}
              </p>
            </div>
          ) : null}
        </>
      ),
    },
    {
      value: 'diff',
      label: t('learnings.diff'),
      content: (
        <>
          {hasBranch ? (
            <p className="m-0 font-mono text-caption text-ink-muted break-all">
              {t('learnings.branch')} {details.branch}{' '}
              <span className="whitespace-nowrap">· {details.commit}</span>
            </p>
          ) : null}
          {details.diff === '' ? (
            <p className="m-0 text-body-sm text-ink-muted">{t('learnings.no-diff')}</p>
          ) : (
            <div
              data-learning-diff=""
              data-text-viewer
              // eslint-disable-next-line borso/no-vertical-scroll-container -- the one list of the sheet is the lines of the diff.
              className="min-h-0 overflow-auto overscroll-contain rounded-sm border border-line bg-surface-raised"
            >
              <LearningDiff diff={details.diff} />
            </div>
          )}
        </>
      ),
    },
  ];
  return (
    <BottomSheet
      title={learning.title}
      closeLabel={t('common.close')}
      height="full"
      onClose={onClose}
    >
      <div data-learning-sheet-body="" className="flex flex-col gap-3 min-h-0 flex-auto">
        <div className="flex items-center gap-2 text-caption text-ink-muted">
          <span className="font-semibold text-ink-soft">{t(look.labelKey)}</span>
          {isUndecided ? null : (
            <span className="ml-auto">
              <Chip tone={selectStatusTone(learning.status)}>
                {t(selectStatusLabelKey(learning.status))}
              </Chip>
            </span>
          )}
        </div>
        <div className="flex flex-col shrink-0 max-h-18">
          <LongText
            title={learning.title}
            titleLine={
              <h2 className="m-0 text-heading text-ink wrap-anywhere">{learning.title}</h2>
            }
          />
        </div>
        {isUndecided ? (
          <ProposalDecisionForm
            slug={learning.slug}
            tabs={tabs}
            options={NO_OPTIONS}
            pageTitles={learning.pageTitles}
            isPending={isWriting}
            startsCommenting={false}
            onDecided={onDecide}
          />
        ) : (
          <>
            <ContentTabs tabs={tabs} />
            <div className="shrink-0">
              <div className="flex flex-col max-h-18">
                <LongText
                  title={learning.title}
                  titleLine={learning.decisions.map((decision) => (
                    <p key={decision} className="m-0 text-caption text-ink-muted">
                      {decision}
                    </p>
                  ))}
                />
              </div>
              {isRevocable ? (
                <div className="mt-1 -ml-3">
                  <RevokeDecisionButton
                    label={t('proposals.revoke')}
                    isDisabled={isWriting}
                    onRevoke={onRevoke}
                  />
                </div>
              ) : null}
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
