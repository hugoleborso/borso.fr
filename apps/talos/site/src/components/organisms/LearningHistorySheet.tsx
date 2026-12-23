import type { Proposal } from '@domain/proposal.core';
import type { JSX } from 'react';
import { useTranslation } from 'react-i18next';
import { BottomSheet } from '../atoms/BottomSheet';
import { LearningEntries } from './LearningEntries';

export interface LearningHistorySheetProps {
  readonly learnings: readonly Proposal[];
  readonly today: string;
  readonly onClose: () => void;
}

// @FollowsBlueprint organism-presentational
export function LearningHistorySheet({
  learnings,
  today,
  onClose,
}: LearningHistorySheetProps): JSX.Element {
  const { t } = useTranslation();
  return (
    <BottomSheet
      title={t('learnings.decided', { count: learnings.length })}
      closeLabel={t('common.close')}
      onClose={onClose}
    >
      <LearningEntries learnings={learnings} today={today} onRevoked={onClose} />
    </BottomSheet>
  );
}
