import { type CSSProperties, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { StageActions } from '@/components/atoms/StageActions';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { IdeaPanel } from '@/components/molecules/IdeaPanel';
import type { CardBodyProps } from '@/components/molecules/card-body.types';
import { NameCardBody } from '@/components/molecules/NameCardBody';
import { ProgressNotKeptBanner } from '@/components/molecules/ProgressNotKeptBanner';
import { ReviewSummary } from '@/components/molecules/ReviewSummary';
import { selectReviewMark } from '@/components/molecules/review-mark.core';
import { TrapCardBody } from '@/components/molecules/TrapCardBody';
import { listReviewCards, type ReviewCard } from '@/decks/card.core';
import type { Idea } from '@/decks/deck.utils';
import { selectDeckName } from '@/decks/idea.utils';
import type { ComponentByFlag, ComponentByKind } from '@/lib/componentTable.types';
import { useSessionStart } from '@/lib/session-start.hook';
import { selectSessionExitScreen } from '@/navigation/app-screen.core';
import { openScreen } from '@/navigation/navigation.store';
import { selectCardSession } from '@/review/daily-plan.core';
import { linePassMachine } from '@/review/line-pass-machine.setup';
import { selectCardIdsToStore } from '@/review/line-progress.core';
import { listPreparedCardIds, prepareLines } from '@/review/prepared-line.core';
import { reviewMachine } from '@/review/review-machine.setup';
import { useReviewLog } from '@/review/review-log.store';
import {
  isIdeaShown,
  isMoveAccepted,
  listAnswerMoves,
  type ReviewSnapshot,
  selectReviewMover,
  selectReviewStatus,
  selectSessionPosition,
} from '@/review/review-machine.utils';
import { openReviewSession } from '@/review/review-session-opening.setup';
import { useTrainerProgress } from '@/review/trainer-progress.hook';
import { useAppState } from '@/state/appState';
import { LinePassStage } from './LinePassStage';
import type { AppScreenProps } from './screen.types';

const NO_HIGHLIGHTS: Record<string, CSSProperties> = {};

// @FollowsBlueprint component-lookup-table
const CARD_BODY_BY_KIND: ComponentByKind<ReviewCard['card']['kind'], CardBodyProps> = {
  name: NameCardBody,
  trap: TrapCardBody,
};

const IDEA_BY_SHOWN: ComponentByFlag<{ idea: Idea | null }> = {
  true: IdeaPanel,
  false: EmptySlot,
};

const BANNER_BY_PROGRESS_KEPT: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: ProgressNotKeptBanner,
};

interface AskedCardProps {
  reviewCard: ReviewCard;
  snapshot: ReviewSnapshot;
  onLeave: () => void;
}

function AskedCard({ reviewCard, snapshot, onLeave }: AskedCardProps) {
  const { t, i18n } = useTranslation();
  const { boardStyle, isMoveSoundOn } = useAppState();
  const isAnswered = snapshot.phase === 'answered';
  const CardBody = CARD_BODY_BY_KIND[reviewCard.card.kind];
  const IdeaSlot = IDEA_BY_SHOWN[`${isIdeaShown(snapshot)}`];
  const status = selectReviewStatus(snapshot);
  const answerMoves = listAnswerMoves(snapshot);
  const deckName = selectDeckName(
    i18n.getResource(i18n.language, 'translation', reviewCard.deckNameKey),
    reviewCard.deckNameKey,
  );
  return (
    <BoardStage
      label={deckName}
      header={
        <BoardStageHeader exitLabel={t('review.leave')} exitIcon="close" onExit={onLeave}>
          <h2 className="min-w-0 text-base font-bold leading-tight tabular-nums line-clamp-2">
            {t('review.progress', {
              deck: deckName,
              position: selectSessionPosition(snapshot),
              total: snapshot.cardCount,
            })}
          </h2>
        </BoardStageHeader>
      }
      board={
        <BoardView
          orientation={reviewCard.readerSide}
          fen={snapshot.fen}
          onMove={(uci) => isMoveAccepted(reviewMachine.playMove(uci))}
          mover={selectReviewMover(snapshot)}
          arrowMoves={answerMoves}
          highlightSquares={NO_HIGHLIGHTS}
          boardStyleId={boardStyle}
          mark={selectReviewMark(status, reviewCard.readerSide, snapshot.shownWrongMoveUci)}
          evaluationBar={null}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          <CardBody
            reviewCard={reviewCard}
            status={status}
            fen={snapshot.fen}
            onChooseName={reviewMachine.chooseName}
          />
          <IdeaSlot idea={reviewCard.idea} />
          <StageActions>
            <Button
              label={t('review.show')}
              isDisabled={isAnswered}
              onActivate={reviewMachine.showMove}
            />
            <Button
              label={t('review.next')}
              variant="primary"
              isDisabled={!isAnswered}
              onActivate={reviewMachine.advance}
            />
          </StageActions>
        </>
      }
    />
  );
}

/**
 * @Blueprint organism-machine-bound
 * @BlueprintName Organism Bound To A State Machine
 * @BlueprintUsage Use for a screen region whose state lives in a hand written machine outside React.
 * @BlueprintDescription Starts the machine once from `useSessionStart`, then reads it through `useSyncExternalStore` with the machine's own `subscribe` and `getSnapshot` passed as stable references rather than inline closures. Everything the markup needs is derived from that snapshot during render through pure selectors, and the two modal flags are read as lookup keys, so the component holds no `useState` mirroring the machine and no effect keeping the two in step.
 */
export function ReviewSession({ decks, deckId }: AppScreenProps) {
  const { t } = useTranslation();
  const progress = useTrainerProgress(decks);
  const { events, isProgressKept } = useReviewLog();
  useSessionStart(() => {
    const { plan, deckProgress } = progress;
    const lines = prepareLines(
      decks,
      deckId === null ? plan.lines : [],
      deckProgress.flatMap((deck) => deck.lines),
    );
    const { cardIds, newCardCount } = selectCardSession(progress, deckId);
    openReviewSession(
      { lines, cardIdsToStore: selectCardIdsToStore(listPreparedCardIds(lines), events, plan.day) },
      { cards: listReviewCards(decks, cardIds), newCardCount },
    );
  });
  const linePass = useSyncExternalStore(linePassMachine.subscribe, linePassMachine.getSnapshot);
  const snapshot = useSyncExternalStore(reviewMachine.subscribe, reviewMachine.getSnapshot);
  const Banner = BANNER_BY_PROGRESS_KEPT[`${isProgressKept}`];

  function leaveSession(): void {
    linePassMachine.leave();
    openScreen(selectSessionExitScreen(deckId));
  }

  if (linePass.current !== null) {
    return (
      <LinePassStage
        snapshot={linePass}
        current={linePass.current}
        isDeckNamed
        nextLabel={t('review.next')}
        headerAction={null}
        endBanner={null}
        onNext={linePassMachine.advance}
        onLeave={leaveSession}
      />
    );
  }
  const asked = snapshot.current;
  if (asked !== null) {
    return <AskedCard reviewCard={asked} snapshot={snapshot} onLeave={leaveSession} />;
  }
  return (
    <div className="flex flex-col gap-3 w-full max-w-xl mx-auto">
      <Banner />
      <ReviewSummary
        recalledCount={linePass.recalledCount + snapshot.recalledCount}
        answeredCount={linePass.answeredCount + snapshot.answeredCount}
        tomorrow={progress.tomorrow}
        onLeave={leaveSession}
      />
    </div>
  );
}
