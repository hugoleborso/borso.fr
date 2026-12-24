import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { Select } from '@/components/atoms/Select';
import { DeckAccuracyRow } from '@/components/molecules/DeckAccuracyRow';
import { RetentionGrid } from '@/components/molecules/RetentionGrid';
import type { BuiltDeck } from '@/decks/deck.utils';
import {
  LABEL_KEY_BY_MEMORY_MEASURE,
  MEMORY_MEASURES,
  type MemoryMeasure,
  selectMemoryMeasure,
} from '@/review/memory-measure.core';
import type { TrainerStatistics } from '@/review/trainer-statistics.core';
import { useAppState } from '@/state/appState';

interface ProgressMemoryProps {
  decks: readonly BuiltDeck[];
  statistics: TrainerStatistics;
}

interface DeckMeasureProps {
  deck: BuiltDeck;
  index: number;
  statistics: TrainerStatistics;
}

function RecentRetentionRow({ deck, index, statistics }: DeckMeasureProps): ReactNode {
  const { boardStyle } = useAppState();
  const share = statistics.recentRetention[index];
  if (share === undefined) return null;
  return <DeckAccuracyRow deck={deck} share={share} measure="retention" boardStyle={boardStyle} />;
}

function WeeklyRetentionRow({ deck, index, statistics }: DeckMeasureProps): ReactNode {
  const { boardStyle } = useAppState();
  const deckWeeks = statistics.retentionWeeks[index];
  if (deckWeeks === undefined) return null;
  return <RetentionGrid deck={deck} weeks={deckWeeks.weeks} boardStyle={boardStyle} />;
}

function AccuracyRow({ deck, index, statistics }: DeckMeasureProps): ReactNode {
  const { boardStyle } = useAppState();
  const share = statistics.accuracy[index];
  if (share === undefined) return null;
  return <DeckAccuracyRow deck={deck} share={share} measure="accuracy" boardStyle={boardStyle} />;
}

// @FollowsBlueprint component-lookup-table
const ROW_BY_MEASURE = {
  retention: RecentRetentionRow,
  weeks: WeeklyRetentionRow,
  accuracy: AccuracyRow,
} as const satisfies Record<MemoryMeasure, (props: DeckMeasureProps) => ReactNode>;

// @FollowsBlueprint organism-table-dispatch
export function ProgressMemory({ decks, statistics }: ProgressMemoryProps) {
  const { t } = useTranslation();
  const [measure, setMeasure] = useState<MemoryMeasure>('retention');
  const DeckMeasure = ROW_BY_MEASURE[measure];
  return (
    <section className="flex flex-col gap-3">
      <Select
        value={measure}
        ariaLabel={t('stats.measure')}
        options={MEMORY_MEASURES.map((value) => ({
          value,
          label: t(LABEL_KEY_BY_MEMORY_MEASURE[value]),
        }))}
        onSelect={(value) => setMeasure(selectMemoryMeasure(value))}
      />
      <Card>
        <ul aria-label={t(LABEL_KEY_BY_MEMORY_MEASURE[measure])} className="flex flex-col">
          {decks.map((deck, index) => (
            <li key={deck.id} className="border-b border-rule last:border-b-0">
              <DeckMeasure deck={deck} index={index} statistics={statistics} />
            </li>
          ))}
        </ul>
      </Card>
    </section>
  );
}
