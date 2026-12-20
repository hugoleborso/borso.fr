import { isDecisionRevocable, type Proposal } from '@domain/proposal.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { Chip } from '../atoms/Chip';
import { Icon } from '../atoms/Icon';
import { LearningDiff } from '../atoms/LearningDiff';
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
  readonly learning: Proposal;
  readonly isUndecided: boolean;
  readonly isWriting: boolean;
  readonly onDecide: (payload: DecisionPayload) => void;
  readonly onRevoke: () => void;
  readonly onClose: () => void;
}

const NO_OPTIONS: readonly string[] = [];

// @FollowsBlueprint organism-presentational
export function LearningSheet({
  learning,
  isUndecided,
  isWriting,
  onDecide,
  onRevoke,
  onClose,
}: LearningSheetProps): JSX.Element {
  const { t } = useTranslation();
  const details = learning.learning ?? { destination: '', branch: '', commit: '', diff: '' };
  const look = selectDestinationLook(details.destination);
  const isRevocable = isDecisionRevocable(learning.status);
  const hasBranch = details.branch !== '';
  return (
    <BottomSheet title={learning.title} closeLabel={t('common.close')} onClose={onClose}>
      <div className="flex flex-col gap-3 min-h-0 flex-1">
        <div
          data-learning-sheet-body=""
          className="flex flex-col gap-3 min-h-0 flex-1 overflow-y-auto overscroll-contain"
        >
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
          <h2 className="m-0 text-heading text-ink">{learning.title}</h2>
          <section>
            <h3 className="m-0 mb-1 text-label text-ink-muted">{t('learnings.what-happened')}</h3>
            <p className="m-0 text-body-sm text-ink">{selectReasonText(learning.why)}</p>
          </section>
          <section className="flex flex-col shrink-0">
            <h3 className="flex flex-wrap items-baseline gap-x-2 m-0 mb-1 text-label text-ink-muted">
              {t('learnings.diff')}
              {hasBranch ? (
                <span className="font-mono text-caption normal-case break-all">
                  {t('learnings.branch')} {details.branch}{' '}
                  <span className="whitespace-nowrap">· {details.commit}</span>
                </span>
              ) : null}
            </h3>
            {details.diff === '' ? (
              <p className="m-0 text-body-sm text-ink-muted">{t('learnings.no-diff')}</p>
            ) : (
              <div
                data-learning-diff=""
                className="min-h-24 max-h-[30dvh] overflow-auto overscroll-contain"
              >
                <LearningDiff diff={details.diff} />
              </div>
            )}
          </section>
          {isUndecided ? (
            <section
              aria-label={t('learnings.next.label')}
              className="flex flex-col gap-1.5 p-3 rounded-md border border-line text-body-sm"
            >
              <p className="flex gap-2 m-0 text-ink">
                <Icon name="check" size={16} className="shrink-0 mt-0.5" />
                {t('learnings.next.accept')}
              </p>
              <p className="flex gap-2 m-0 text-ink-soft">
                <Icon name="close" size={16} className="shrink-0 mt-0.5" />
                {t('learnings.next.refuse')}
              </p>
            </section>
          ) : null}
        </div>
        {isUndecided ? (
          <ProposalDecisionForm
            slug={learning.slug}
            options={NO_OPTIONS}
            isPending={isWriting}
            startsCommenting={false}
            onDecided={onDecide}
          />
        ) : (
          <div>
            {learning.decisions.map((decision) => (
              <p key={decision} className="m-0 text-caption text-ink-muted">
                {decision}
              </p>
            ))}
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
        )}
      </div>
    </BottomSheet>
  );
}
