import { useTranslation } from 'react-i18next';
import { Panel } from '@/components/atoms/Panel';
import { DeckAccuracyRow } from '@/components/molecules/DeckAccuracyRow';
import { RetentionGrid } from '@/components/molecules/RetentionGrid';
import type { BuiltDeck } from '@/decks/deck.utils';
import type { TrainerStatistics } from '@/review/trainer-statistics.core';
import { useAppState } from '@/state/appState';

interface ProgressMemoryProps {
  decks: readonly BuiltDeck[];
  statistics: TrainerStatistics;
}

// @FollowsBlueprint organism-presentational
export function ProgressMemory({ decks, statistics }: ProgressMemoryProps) {
  const { t } = useTranslation();
  const { boardStyle } = useAppState();
  return (
    <>
      <Panel title={t('stats.recent-retention.title')}>
        <div className="flex flex-col">
          {decks.map((deck, index) => {
            const share = statistics.recentRetention[index];
            if (share === undefined) return null;
            return (
              <DeckAccuracyRow
                key={deck.id}
                deck={deck}
                share={share}
                measure="retention"
                boardStyle={boardStyle}
              />
            );
          })}
        </div>
      </Panel>
      <Panel title={t('stats.retention.title')}>
        <p className="text-sm text-ink-muted">{t('stats.retention.caption')}</p>
        <div className="flex flex-col">
          {decks.map((deck, index) => {
            const deckWeeks = statistics.retentionWeeks[index];
            if (deckWeeks === undefined) return null;
            return (
              <RetentionGrid
                key={deck.id}
                deck={deck}
                weeks={deckWeeks.weeks}
                boardStyle={boardStyle}
              />
            );
          })}
        </div>
      </Panel>
      <Panel title={t('stats.accuracy.title')}>
        <p className="text-sm text-ink-muted">{t('stats.accuracy.caption')}</p>
        <div className="flex flex-col">
          {decks.map((deck, index) => {
            const share = statistics.accuracy[index];
            if (share === undefined) return null;
            return (
              <DeckAccuracyRow
                key={deck.id}
                deck={deck}
                share={share}
                measure="accuracy"
                boardStyle={boardStyle}
              />
            );
          })}
        </div>
      </Panel>
    </>
  );
}
