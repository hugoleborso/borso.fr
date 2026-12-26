import { useTranslation } from 'react-i18next';
import { CountFigure } from '@/components/atoms/CountFigure';

interface DailyCountsProps {
  lineCount: number;
  cardCount: number;
}

// @FollowsBlueprint molecule-presentational
export function DailyCounts({ lineCount, cardCount }: DailyCountsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-4">
      <CountFigure label={t('today.lines', { count: lineCount })} value={String(lineCount)} />
      <CountFigure label={t('today.cards', { count: cardCount })} value={String(cardCount)} />
    </div>
  );
}
