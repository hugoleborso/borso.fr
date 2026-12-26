import { type CSSProperties, type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { LineEnd } from '@/components/molecules/LineEnd';
import { LinePassQuestion } from '@/components/molecules/LinePassQuestion';
import { selectDeckName } from '@/decks/idea.utils';
import { formatLineName } from '@/decks/move-notation.utils';
import { linePassMachine } from '@/review/line-pass-machine.setup';
import {
  type CurrentLine,
  type LinePassMode,
  type LinePassSnapshot,
  listReaderMoves,
} from '@/review/line-pass-machine.utils';
import {
  countKnownMoves,
  isLineEnded,
  isLineMoveKept,
  listPassArrows,
  selectOpponentMove,
  selectPassMark,
  selectPassMover,
  selectPassPosition,
  selectShownMove,
  selectTurnPrompt,
} from '@/review/line-pass-view.core';
import { useAppState } from '@/state/appState';
import { DeckLineStepper } from './DeckLineStepper';

const NO_HIGHLIGHTS: Record<string, CSSProperties> = {};

const PASS_KEY_BY_MODE = {
  guided: 'decks.line-pass.guided',
  memory: 'decks.line-pass.memory',
} as const satisfies Record<LinePassMode, string>;

interface LinePassStageProps {
  snapshot: LinePassSnapshot;
  current: CurrentLine;
  isDeckNamed: boolean;
  nextLabel: string;
  headerAction: ReactNode;
  endBanner: ReactNode;
  onNext: () => void;
  onLeave: () => void;
}

// @FollowsBlueprint organism-presentational
export function LinePassStage({
  snapshot,
  current,
  isDeckNamed,
  nextLabel,
  headerAction,
  endBanner,
  onNext,
  onLeave,
}: LinePassStageProps) {
  const { t, i18n } = useTranslation();
  const { boardStyle, isMoveSoundOn } = useAppState();
  const [isStepperOpen, setIsStepperOpen] = useState(false);
  const { prepared, pass } = current;
  const { deck, line } = prepared;
  const lineName = formatLineName(line.name, i18n.language);
  const deckName = selectDeckName(
    i18n.getResource(i18n.language, 'translation', deck.nameKey),
    deck.nameKey,
  );
  if (isStepperOpen) {
    return <DeckLineStepper deck={deck} line={line} onClose={() => setIsStepperOpen(false)} />;
  }
  const isEnded = isLineEnded(snapshot);
  const moveCount = listReaderMoves(prepared).length;
  return (
    <BoardStage
      label={lineName}
      header={
        <BoardStageHeader exitLabel={t('review.leave')} exitIcon="close" onExit={onLeave}>
          <div className="flex-1 min-w-0">
            <h2 className="text-base font-bold leading-tight truncate">{lineName}</h2>
            <p className="flex text-sm leading-tight text-ink-muted tabular-nums">
              {isDeckNamed ? <span className="truncate">{deckName}</span> : null}
              {isDeckNamed ? <span className="shrink-0 whitespace-pre"> · </span> : null}
              <span className="shrink-0">
                {t(PASS_KEY_BY_MODE[pass.mode], {
                  position: selectPassPosition(current, snapshot),
                  total: moveCount,
                })}
              </span>
            </p>
          </div>
          {headerAction}
        </BoardStageHeader>
      }
      board={
        <BoardView
          orientation={deck.side}
          fen={snapshot.fen}
          onMove={(uci) => isLineMoveKept(linePassMachine.playMove(uci))}
          onQueuedMove={(uci) => isLineMoveKept(linePassMachine.playQueuedMove(uci))}
          mover={selectPassMover(snapshot)}
          arrowMoves={listPassArrows(snapshot)}
          highlightSquares={NO_HIGHLIGHTS}
          boardStyleId={boardStyle}
          mark={selectPassMark(snapshot)}
          evaluationBar={null}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        isEnded ? (
          <LineEnd
            knownCount={countKnownMoves(current)}
            moveCount={moveCount}
            isNewlyLearned={!prepared.isLearned}
            nextLabel={nextLabel}
            banner={endBanner}
            onStepThrough={() => setIsStepperOpen(true)}
            onNext={onNext}
          />
        ) : (
          <LinePassQuestion
            mode={pass.mode}
            shownMove={selectShownMove(snapshot)}
            opponentMove={selectOpponentMove(current)}
            turnPrompt={selectTurnPrompt(snapshot)}
            onShow={linePassMachine.showMove}
          />
        )
      }
    />
  );
}
