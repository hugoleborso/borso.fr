import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ProgressNotKeptBanner } from '@/components/molecules/ProgressNotKeptBanner';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { useSessionStart } from '@/lib/session-start.hook';
import { openScreen } from '@/navigation/navigation.store';
import { isPersonalDeck } from '@/personal-deck/personal-deck.core';
import { recordDeckLineChange } from '@/personal-deck/personal-deck-effects.setup';
import { findDeckProgress } from '@/review/daily-plan.core';
import { linePassMachine } from '@/review/line-pass-machine.setup';
import {
  type LineRef,
  selectCardIdsToStore,
  selectDeckAction,
  selectLinesAfter,
} from '@/review/line-progress.core';
import {
  buildPreparedLineRef,
  listPreparedCardIds,
  type PreparedLine,
  prepareLines,
} from '@/review/prepared-line.core';
import { useReviewLog } from '@/review/review-log.store';
import { openLineSession } from '@/review/review-session-opening.setup';
import { useTrainerProgress } from '@/review/trainer-progress.hook';
import { LinePassStage } from './LinePassStage';
import type { AppScreenProps } from './screen.types';

// @FollowsBlueprint component-lookup-table
const BANNER_BY_PROGRESS_KEPT: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: ProgressNotKeptBanner,
};

interface RemoveLineProps {
  prepared: PreparedLine;
}

function RemoveLineButton({ prepared: { deck, line } }: RemoveLineProps) {
  const { t } = useTranslation();
  function removeLine(): void {
    linePassMachine.leave();
    openScreen({ kind: 'deck', deckId: deck.id });
    recordDeckLineChange({
      kind: 'line-removed',
      side: deck.side,
      movesUci: line.movesUci,
      openingName: null,
    });
  }
  return <Button label={t('decks.line-stepper.remove')} variant="quiet" onActivate={removeLine} />;
}

const REMOVE_BY_PERSONAL_DECK: ComponentByFlag<RemoveLineProps> = {
  true: RemoveLineButton,
  false: EmptySlot,
};

// @FollowsBlueprint organism-machine-bound
export function LineSession({ decks, deckId, lineName = null }: AppScreenProps) {
  const { t } = useTranslation();
  const progress = useTrainerProgress(decks);
  const { events, isProgressKept } = useReviewLog();
  const deckLines = findDeckProgress(progress, String(deckId))?.lines ?? [];
  const snapshot = useSyncExternalStore(linePassMachine.subscribe, linePassMachine.getSnapshot);
  const { current, isLastLine, finishedLines } = snapshot;
  const { lines: nextLines } = selectDeckAction(deckLines, progress.plan.day, finishedLines);

  function startLines(refs: readonly LineRef[]): void {
    const lines = prepareLines(decks, refs, deckLines);
    openLineSession({
      lines,
      cardIdsToStore: selectCardIdsToStore(listPreparedCardIds(lines), events, progress.plan.day),
    });
  }

  useSessionStart(() => {
    const askedLine = deckLines.filter((line) => line.lineName === lineName);
    startLines(askedLine.length === 0 ? nextLines : askedLine);
  });
  if (current === null) return null;
  const { deck } = current.prepared;
  const linesAfter = selectLinesAfter(buildPreparedLineRef(current.prepared), nextLines);
  const isDeckOver = linesAfter.length === 0;
  const Banner = BANNER_BY_PROGRESS_KEPT[`${isProgressKept}`];
  const RemoveLine = REMOVE_BY_PERSONAL_DECK[`${isPersonalDeck(deck.id)}`];

  function leaveSession(): void {
    linePassMachine.leave();
    openScreen({ kind: 'deck', deckId: deck.id });
  }

  function goOn(): void {
    linePassMachine.advance();
    if (!isLastLine) return;
    if (isDeckOver) leaveSession();
    else startLines(linesAfter);
  }

  const lastLabel = isDeckOver ? t('review.completed.back') : t('decks.line-pass.next');
  return (
    <LinePassStage
      snapshot={snapshot}
      current={current}
      isDeckNamed={false}
      nextLabel={isLastLine ? lastLabel : t('review.next')}
      headerAction={<RemoveLine prepared={current.prepared} />}
      endBanner={<Banner />}
      onNext={goOn}
      onLeave={leaveSession}
    />
  );
}
