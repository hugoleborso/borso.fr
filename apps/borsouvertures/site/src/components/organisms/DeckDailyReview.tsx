import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { Panel } from '@/components/atoms/Panel';
import { DailyCounts } from '@/components/molecules/DailyCounts';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { openScreen } from '@/navigation/navigation.store';
import type { TrainerProgress } from '@/review/daily-plan.core';

interface DeckDailyReviewProps {
  progress: TrainerProgress;
}

function NothingLeft() {
  const { t } = useTranslation();
  return <p className="max-w-[65ch] text-ink-muted">{t('today.nothing-left')}</p>;
}

const NOTHING_LEFT_BY_EMPTY_PLAN: ComponentByFlag<Record<string, never>> = {
  true: NothingLeft,
  false: EmptySlot,
};

// @FollowsBlueprint organism-presentational
export function DeckDailyReview({ progress }: DeckDailyReviewProps) {
  const { t } = useTranslation();
  const isPlanEmpty = progress.sessionCardIds.length === 0;
  const NothingLeftSlot = NOTHING_LEFT_BY_EMPTY_PLAN[`${isPlanEmpty}`];
  return (
    <Panel title={t('today.title')}>
      <DailyCounts
        dueCount={progress.plan.dueCardIds.length}
        newCount={progress.plan.newCardIds.length}
      />
      <NothingLeftSlot />
      <Button
        label={t('today.start')}
        variant="primary"
        isDisabled={isPlanEmpty}
        onActivate={() => openScreen({ kind: 'review-session', deckId: null })}
      />
    </Panel>
  );
}
