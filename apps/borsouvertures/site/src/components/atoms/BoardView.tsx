import { type CSSProperties, type ReactNode, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { Arrow } from 'react-chessboard';
import { Chessboard, defaultArrowOptions } from 'react-chessboard';
import type { ValueByFlag } from '@/lib/componentTable.types';
import { fadeTakenPiece } from '@/lib/board-motion.setup';
import { EVALUATION_BAR_WIDTH_PX } from '@/lib/viewport.utils';
import type { EvaluationBarView } from '@/opponent/stockfish-evaluation.core';
import type { Side } from '@/state/persistedState.utils';
import { getBoardAppearance } from '@/theme/boardAppearance';
import type { BoardThemeId } from '@/theme/boardThemes.utils';
import type { BoardMover, MovableSide } from './board-gesture.utils';
import {
  listPromotionChoices,
  listQueuedSquares,
  listSelectedTargets,
} from './board-interaction.utils';
import { type BoardMark, placeBoardMark, selectMarkSquare } from './board-mark.utils';
import { findPlayedSquares, listCheckedKingSquares } from './board-moves.utils';
import { useBoardPlay } from './board-play.hook';
import { placeOnSquare } from './board-pointer.utils';
import { formatPieceSlides } from './board-slides.utils';
import { buildBoardSquareStyles } from './board-square-styles.utils';
import { BoardMarkDisc } from './BoardMarkDisc';
import { buildNamedPieces, drawPiece } from './boardPieces';
import { EvaluationBar } from './EvaluationBar';
import { buildMovingPieces } from './MovingPieces';
import { QueuedMovePlayer } from './QueuedMovePlayer';

const BOARD_BORDER_RADIUS = '0';
const NOTATION_STYLE: CSSProperties = { fontSize: '0.6875rem', fontWeight: 700 };

type IsMoveAccepted = (uci: string) => boolean;

const BOARD_CLASS =
  'relative flex justify-center self-center shrink-0 -mx-4 select-none shadow-board ' +
  'touch-manipulation [-webkit-touch-callout:none] roomy:mx-0 [--board-lift-y:0px] [--board-lift-scale:1.15] ' +
  'pointer-coarse:[--board-lift-y:-65%] pointer-coarse:[--board-lift-scale:1.7]';

// @FollowsBlueprint component-lookup-table
const STILL_PIECES_CLASS_BY_MOVABLE_SIDE = {
  white: `${BOARD_CLASS} [&_[data-piece^=b]]:touch-manipulation!`,
  black: `${BOARD_CLASS} [&_[data-piece^=w]]:touch-manipulation!`,
  none: `${BOARD_CLASS} [&_[data-piece]]:touch-manipulation!`,
} as const satisfies Record<MovableSide, string>;

const PIECES_CLASS_BY_HIDDEN: ValueByFlag<string> = {
  true: 'relative shrink-0 [&_[data-piece]]:invisible',
  false: 'relative shrink-0',
};

function ignoreSquareTap(): void {
  return undefined;
}

const AIM_CLASS =
  'pointer-events-none absolute left-0 top-0 size-1/4 -ml-[12.5%] -mt-[12.5%] rounded-full ' +
  'bg-white/40';

const TAKEN_PIECE_CLASS = 'pointer-events-none absolute size-[12.5%] opacity-0';

const PROMOTION_CHOICE_CLASS =
  'absolute z-10 flex items-center justify-center bg-page outline-1 outline-rule';

const HALF = 0.5;

interface BoardViewProps {
  orientation: Side;
  fen: string;
  onMove: IsMoveAccepted;
  mover: BoardMover;
  arrows: Arrow[];
  highlightSquares: Record<string, CSSProperties>;
  boardStyleId: BoardThemeId;
  boardWidth: number;
  mark: BoardMark | null;
  evaluationBar: EvaluationBarView | null;
  isMoveSoundOn: boolean;
  arePiecesHidden?: boolean;
  celebration?: ReactNode;
  onSquareTap?: (square: string) => void;
}

// @FollowsBlueprint atom-plain
export function BoardView({
  orientation,
  fen,
  onMove,
  mover,
  arrows,
  highlightSquares,
  boardStyleId,
  boardWidth,
  mark,
  evaluationBar,
  isMoveSoundOn,
  arePiecesHidden = false,
  celebration = null,
  onSquareTap = ignoreSquareTap,
}: BoardViewProps) {
  const { t } = useTranslation();
  const { theme } = getBoardAppearance(boardStyleId);
  const pieces = useMemo(() => buildMovingPieces(buildNamedPieces(t)), [t]);
  const play = useBoardPlay({ fen, orientation, mover, isMoveSoundOn, onMove, onSquareTap });
  const { previousFen, movableSide, pointer, slides, boardPointer } = play;
  const playedSquares = useMemo(() => findPlayedSquares(previousFen, fen), [previousFen, fen]);
  const checkedKingSquares = useMemo(
    () => (arePiecesHidden ? [] : listCheckedKingSquares(fen)),
    [arePiecesHidden, fen],
  );
  const targets = useMemo(
    () => (arePiecesHidden ? [] : listSelectedTargets(pointer, movableSide)),
    [arePiecesHidden, pointer, movableSide],
  );
  const squareStyles = buildBoardSquareStyles({
    givenStyles: highlightSquares,
    playedSquares,
    selectedSquare: pointer.selectedSquare,
    targets,
    checkedKingSquares,
    markedSquares: pointer.markedSquares,
    lightHighlight: theme.lightHighlight,
    darkHighlight: theme.darkHighlight,
    queuedSquares: listQueuedSquares(pointer),
  });
  const promotionChoices = listPromotionChoices(pointer.pendingPromotion, orientation);
  const isPromotionAsked = promotionChoices.length > 0;
  const markBox = placeBoardMark(selectMarkSquare(mark, playedSquares), orientation);
  const barWidth = evaluationBar === null ? 0 : EVALUATION_BAR_WIDTH_PX;

  return (
    <div
      className={STILL_PIECES_CLASS_BY_MOVABLE_SIDE[movableSide]}
      style={{ width: `${boardWidth + barWidth}px` }}
    >
      {evaluationBar === null ? null : <EvaluationBar view={evaluationBar} />}
      <div
        className={PIECES_CLASS_BY_HIDDEN[`${arePiecesHidden}`]}
        style={{ width: `${boardWidth}px` }}
        data-piece-slides={formatPieceSlides(slides)}
        data-board-side={orientation}
      >
        <div {...boardPointer.handlers}>
          <Chessboard
            options={{
              id: 'bors-board',
              showNotation: !arePiecesHidden,
              position: fen,
              pieces,
              boardOrientation: orientation,
              darkSquareStyle: { backgroundColor: theme.dark },
              lightSquareStyle: { backgroundColor: theme.light },
              darkSquareNotationStyle: { color: theme.labelOnDark },
              lightSquareNotationStyle: { color: theme.labelOnLight },
              alphaNotationStyle: { ...NOTATION_STYLE, position: 'absolute', bottom: 1, right: 3 },
              numericNotationStyle: { ...NOTATION_STYLE, position: 'absolute', top: 1, left: 3 },
              boardStyle: { borderRadius: BOARD_BORDER_RADIUS },
              arrowOptions: {
                ...defaultArrowOptions,
                colors: { ...defaultArrowOptions.colors, default: theme.arrow },
              },
              arrows,
              squareStyles,
              showAnimations: false,
              allowDragging: movableSide !== 'none',
              ...play.events,
            }}
          />
        </div>
        <div ref={boardPointer.aimRef} hidden data-board-aim className={AIM_CLASS} />
        {slides.map(({ toSquare, takenPiece }) =>
          takenPiece === null ? null : (
            <div
              key={`${fen} ${toSquare}`}
              ref={fadeTakenPiece}
              aria-hidden
              data-taken-piece
              className={TAKEN_PIECE_CLASS}
              style={placeOnSquare(toSquare, orientation)}
            >
              {drawPiece(takenPiece)}
            </div>
          ),
        )}
        {play.isQueuedMoveReady ? <QueuedMovePlayer key={fen} onDue={play.playQueuedMove} /> : null}
        {mark === null ? null : <BoardMarkDisc tone={mark.tone} box={markBox} />}
        <span
          className="absolute"
          style={{
            left: `${markBox.leftPercent + markBox.sizePercent * HALF}%`,
            top: `${markBox.topPercent + markBox.sizePercent * HALF}%`,
          }}
        >
          {celebration}
        </span>
        {isPromotionAsked ? (
          <div className="absolute inset-0 z-30">
            <button
              type="button"
              aria-label={t('board.promotion.cancel')}
              className="absolute inset-0 bg-scrim"
              onClick={play.cancelPromotion}
            />
            {promotionChoices.map((choice) => (
              <button
                key={choice.piece}
                type="button"
                aria-label={t(choice.labelKey)}
                className={PROMOTION_CHOICE_CLASS}
                style={{
                  left: `${choice.leftPercent}%`,
                  top: `${choice.topPercent}%`,
                  width: '12.5%',
                  height: '12.5%',
                }}
                onClick={() => {
                  play.choosePromotion(choice.piece);
                }}
              >
                {drawPiece(choice.pieceType)}
              </button>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}
