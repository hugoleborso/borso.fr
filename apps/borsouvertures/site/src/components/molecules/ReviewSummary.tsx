import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { Panel } from '@/components/atoms/Panel';
import type { DayCounts } from '@/review/daily-plan.core';
import { selectRecalledPercent } from '@/review/review-machine.utils';

interface ReviewSummaryProps {
  recalledCount: number;
  answeredCount: number;
  tomorrow: DayCounts;
  onLeave: () => void;
}

// @FollowsBlueprint molecule-presentational
export function ReviewSummary({
  recalledCount,
  answeredCount,
  tomorrow,
  onLeave,
}: ReviewSummaryProps) {
  const { t } = useTranslation();
  return (
    <Panel title={t('review.completed.title')}>
      <p>
        {t('review.completed.recalled-share', {
          recalled: recalledCount,
          total: answeredCount,
          percent: selectRecalledPercent(recalledCount, answeredCount),
        })}
      </p>
      <p>
        {t('review.completed.due-tomorrow', {
          lines: tomorrow.lineCount,
          cards: tomorrow.cardCount,
        })}
      </p>
      <Button label={t('review.completed.back')} variant="primary" onActivate={onLeave} />
    </Panel>
  );
}
