import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { DailyCounts } from '@/components/molecules/DailyCounts';
import { DeckLineRow } from '@/components/molecules/DeckLineRow';
import { findDeck } from '@/decks/card.core';
import type { BuiltDeck } from '@/decks/deck.utils';
import { findDeckLine } from '@/decks/line-stepper.utils';
import { NewCardsPerDaySelect } from '@/components/molecules/NewCardsPerDaySelect';
import { openScreen } from '@/navigation/navigation.store';
import { countDailyCards, isPlanEmpty, type TrainerProgress } from '@/review/daily-plan.core';
import type { LineRef } from '@/review/line-progress.core';
import { useAppState } from '@/state/appState';

interface NothingLeftProps {
  decks: readonly BuiltDeck[];
  nextLine: LineRef | null;
}

function NothingLeft({ decks, nextLine }: NothingLeftProps) {
  const { t } = useTranslation();
  const { boardStyle } = useAppState();
  const deck = nextLine === null ? null : findDeck(decks, nextLine.deckId);
  const line = findDeckLine(deck?.lines ?? [], nextLine?.lineName ?? null);
  const message = <p className="max-w-[65ch] text-ink-muted">{t('today.nothing-left')}</p>;
  if (deck === null || line === null) return message;
  function learnLine(lineName: string): void {
    if (deck !== null) openScreen({ kind: 'line-session', deckId: deck.id, lineName });
  }
  return (
    <>
      {message}
      <DeckLineRow
        line={line}
        side={deck.side}
        boardStyle={boardStyle}
        isLearned={false}
        onOpen={learnLine}
      />
      <Button label={t('decks.learn')} variant="primary" onActivate={() => learnLine(line.name)} />
    </>
  );
}

interface DeckDailyReviewProps {
  decks: readonly BuiltDeck[];
  progress: TrainerProgress;
}

// @FollowsBlueprint organism-presentational
export function DeckDailyReview({ decks, progress }: DeckDailyReviewProps) {
  const { t } = useTranslation();
  const { plan, nextLine } = progress;
  const { newCardsPerDay } = useAppState();
  const isNothingLeft = isPlanEmpty(plan);
  return (
    <div className="flex flex-col gap-3 with-offer:shorter:gap-1 sideways:grid sideways:grid-cols-2 sideways:items-start sideways:gap-x-6">
      <DailyCounts lineCount={plan.lines.length} cardCount={countDailyCards(plan)} />
      <div className="flex flex-col gap-3 with-offer:shorter:gap-1 sideways:col-start-2 sideways:row-span-2 sideways:row-start-1">
        {isNothingLeft ? (
          <NothingLeft decks={decks} nextLine={nextLine} />
        ) : (
          <Button
            label={t('today.start')}
            variant="primary"
            onActivate={() => openScreen({ kind: 'review-session', deckId: null })}
          />
        )}
      </div>
      <div className="mt-2 [[data-band]~main_&]:shorter:mt-0">
        <NewCardsPerDaySelect newCardsPerDay={newCardsPerDay} />
      </div>
    </div>
  );
}
