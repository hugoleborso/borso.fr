import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { StageActions } from '@/components/atoms/StageActions';
import { StatusBand } from '@/components/atoms/StatusBand';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { IconButton } from '@/components/molecules/IconButton';
import type { BuiltDeck } from '@/decks/deck.utils';
import { formatNotation } from '@/decks/move-notation.utils';
import { useStockfishEvaluation } from '@/lib/queries/stockfish-evaluation.queries';
import { deckGameMachine } from '@/opponent/deck-game-machine.setup';
import {
  type DeckGameSnapshot,
  type DeckGameStatus,
  isDeckGameMoveAccepted,
  selectDeckGameMover,
  selectDeckGameStatus,
} from '@/opponent/deck-game-machine.utils';
import type { MoveSource } from '@/opponent/deck-game-moves.utils';
import { selectShownEvaluationBar } from '@/opponent/stockfish-evaluation.core';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';

const NO_ARROWS: readonly string[] = [];

const STATUS_KEY_BY_STATUS = {
  'reader-to-move': 'opponent.status.reader-to-move',
  'book-moving': 'opponent.status.book-moving',
  'stockfish-moving': 'opponent.status.stockfish-moving',
  'reader-won': 'opponent.status.reader-won',
  'opponent-won': 'opponent.status.opponent-won',
  draw: 'opponent.status.draw',
  'stockfish-unavailable': 'opponent.status.stockfish-unavailable',
  'stockfish-illegal-move': 'opponent.status.stockfish-illegal-move',
} as const satisfies Record<DeckGameStatus, string>;

const SOURCE_KEY_BY_SOURCE = {
  book: 'opponent.source.book',
  stockfish: 'opponent.source.stockfish',
} as const satisfies Record<MoveSource, string>;

const LAST_MOVE_KEY_BY_SOURCE = {
  book: 'opponent.last-move.book',
  stockfish: 'opponent.last-move.stockfish',
} as const satisfies Record<MoveSource, string>;

interface DeckGameProps {
  deck: BuiltDeck;
  deckName: string;
  snapshot: DeckGameSnapshot;
}

function isReaderMoveAccepted(uci: string): boolean {
  return isDeckGameMoveAccepted(deckGameMachine.playMove(uci));
}

// @FollowsBlueprint organism-presentational
export function DeckGame({ deck, deckName, snapshot }: DeckGameProps) {
  const { t, i18n } = useTranslation();
  const { boardStyle, isEvaluationBarShown, isMoveSoundOn } = useAppState();
  const evaluationReading = useStockfishEvaluation(snapshot.fen, isEvaluationBarShown);
  const { lastOpponentMove, missedBookMove } = snapshot;
  return (
    <BoardStage
      label={deckName}
      header={
        <BoardStageHeader
          exitLabel={t('opponent.leave')}
          exitIcon="close"
          onExit={deckGameMachine.leave}
        >
          <h2 className="min-w-0 text-base font-bold leading-tight line-clamp-2">{deckName}</h2>
        </BoardStageHeader>
      }
      board={
        <BoardView
          orientation={snapshot.readerSide}
          fen={snapshot.fen}
          onMove={isReaderMoveAccepted}
          mover={selectDeckGameMover(snapshot)}
          arrowMoves={NO_ARROWS}
          highlightSquares={buildHighlightStyles(
            snapshot.lastMoveSquares,
            getBoardAppearance(boardStyle).theme,
          )}
          boardStyleId={boardStyle}
          mark={null}
          evaluationBar={selectShownEvaluationBar(
            isEvaluationBarShown,
            evaluationReading,
            snapshot.readerSide,
          )}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          <div role="status" aria-live="polite" className="flex flex-col gap-2">
            <StatusBand
              label={
                missedBookMove === null
                  ? t(SOURCE_KEY_BY_SOURCE[snapshot.moveSource])
                  : t('opponent.source.left-deck', {
                      move: formatNotation(missedBookMove, i18n.language),
                    })
              }
              value={t(STATUS_KEY_BY_STATUS[selectDeckGameStatus(snapshot)])}
            />
            <p className="min-h-5 text-base leading-5 text-ink-muted">
              {lastOpponentMove === null
                ? null
                : t(LAST_MOVE_KEY_BY_SOURCE[lastOpponentMove.source], {
                    move: formatNotation(lastOpponentMove.notation, i18n.language),
                  })}
            </p>
          </div>
          <StageActions>
            <div className="flex flex-none!">
              <IconButton
                label={t('explore.back')}
                icon="undo"
                variant="outlined"
                isDisabled={!snapshot.isTakeBackPossible}
                onActivate={deckGameMachine.takeBack}
              />
            </div>
            <Button label={t('opponent.new-game')} onActivate={() => deckGameMachine.start(deck)} />
          </StageActions>
        </>
      }
    />
  );
}
