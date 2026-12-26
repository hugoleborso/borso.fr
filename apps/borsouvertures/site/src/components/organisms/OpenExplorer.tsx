import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { StageActions } from '@/components/atoms/StageActions';
import { ToggleSlider } from '@/components/atoms/ToggleSlider';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { ExplorerMoveRow } from '@/components/atoms/ExplorerMoveRow';
import { ExplorerMovesSheet } from '@/components/molecules/ExplorerMovesSheet';
import { IconButton } from '@/components/molecules/IconButton';
import { formatNumberedLine } from '@/decks/card.core';
import { formatLineName, formatNotation } from '@/decks/move-notation.utils';
import {
  applyExplorerMove,
  type ExplorerLine,
  hasMoreCandidates,
  listCandidateMoves,
  listFirstCandidates,
  selectExplorerPosition,
  selectLastMoveSquares,
  takeBackMove,
} from '@/explorer/explorer.core';
import { replaceExplorerMoves, useExplorerMoves } from '@/explorer/explorer.store';
import { useStockfishEvaluation } from '@/lib/queries/stockfish-evaluation.queries';
import { openScreen } from '@/navigation/navigation.store';
import { selectShownEvaluationBar } from '@/opponent/stockfish-evaluation.core';
import { checkLineAdd, type LineAddRefusal } from '@/personal-deck/personal-deck.core';
import { recordDeckLineChange } from '@/personal-deck/personal-deck-effects.setup';
import { usePersonalLines } from '@/personal-deck/personal-decks.hook';
import { setSide, useAppState } from '@/state/appState';
import type { Side } from '@/state/persistedState.utils';
import { getBoardAppearance } from '@/theme/boardAppearance';

const NO_MOVES: readonly string[] = [];

const REFUSAL_KEY_BY_REASON = {
  illegal: 'explore.add.illegal',
  'no-reader-move': 'explore.add.no-reader-move',
  'already-in-deck': 'explore.add.already-in-deck',
  conflicts: 'explore.add.conflicts',
} as const satisfies Record<LineAddRefusal, string>;

const TITLE_KEY_BY_IS_AT_START = {
  true: 'explore.title',
  false: 'explore.unnamed',
} as const satisfies Record<`${boolean}`, string>;

const SIDE_KEY_BY_SIDE = {
  white: 'explore.side.white',
  black: 'explore.side.black',
} as const satisfies Record<Side, string>;

// @FollowsBlueprint component-lookup-table
const SIDE_BY_IS_BLACK: Record<`${boolean}`, Side> = { true: 'black', false: 'white' };

const PANEL_LINE_CLASS_BY_IS_NOTICE: Record<`${boolean}`, string> = {
  true: 'min-w-0 text-sm font-bold leading-tight',
  false: 'min-w-0 font-mono text-sm text-ink-muted truncate',
};

interface OpenExplorerProps {
  lines: ExplorerLine[];
}

// @FollowsBlueprint organism-history-one-page-at-a-time
export function OpenExplorer({ lines }: OpenExplorerProps) {
  const { t, i18n } = useTranslation();
  const { side, boardStyle, isEvaluationBarShown, isMoveSoundOn } = useAppState();
  const playedMovesUci = useExplorerMoves();
  const personalLines = usePersonalLines();
  const [notice, setNotice] = useState<string | null>(null);
  const [isListOpen, setIsListOpen] = useState(false);
  const position = useMemo(
    () => selectExplorerPosition(lines, playedMovesUci),
    [lines, playedMovesUci],
  );
  const evaluationReading = useStockfishEvaluation(position.fen, isEvaluationBarShown);
  const { theme } = getBoardAppearance(boardStyle);
  const addCheck = checkLineAdd(personalLines, { side, movesUci: playedMovesUci });
  const isAddBlocked =
    playedMovesUci.length === 0 || (!addCheck.ok && addCheck.reason === 'already-in-deck');
  const isAtStart = playedMovesUci.length === 0;
  const openingName = formatLineName(
    position.lastNamed?.name ?? t(TITLE_KEY_BY_IS_AT_START[`${isAtStart}`]),
    i18n.language,
  );
  const movePath =
    position.movesSan.length === 0
      ? t('explore.start')
      : formatNotation(formatNumberedLine(position.movesSan), i18n.language);
  const highlightSquares = buildHighlightStyles(selectLastMoveSquares(playedMovesUci), theme);
  const candidateMoves = listCandidateMoves(position);
  const hasMoreMoves = hasMoreCandidates(position);
  const allMovesLabel = t('explore.all-moves', { count: candidateMoves.length });

  function showMoves(nextMovesUci: readonly string[]): void {
    setNotice(null);
    setIsListOpen(false);
    replaceExplorerMoves(nextMovesUci);
  }

  function didPlayMove(uci: string): boolean {
    const nextMovesUci = applyExplorerMove(playedMovesUci, uci);
    if (nextMovesUci === null) return false;
    showMoves(nextMovesUci);
    return true;
  }

  function addLine(): void {
    if (!addCheck.ok) {
      const move = formatNotation(addCheck.conflictingMoveSan ?? '', i18n.language);
      setNotice(t(REFUSAL_KEY_BY_REASON[addCheck.reason], { move }));
      return;
    }
    recordDeckLineChange({
      kind: 'line-added',
      side,
      movesUci: playedMovesUci,
      openingName: position.lastNamed?.name ?? null,
    });
    setNotice(t('explore.add.added', { side: t(SIDE_KEY_BY_SIDE[side]) }));
  }

  return (
    <BoardStage
      label={t('explore.title')}
      header={
        <BoardStageHeader
          exitLabel={t('explore.leave')}
          exitIcon="chevron-left"
          onExit={() => openScreen({ kind: 'train' })}
        >
          <h2
            aria-live="polite"
            className="flex-1 min-w-0 text-base font-bold leading-tight line-clamp-2"
          >
            {openingName}
          </h2>
          <ToggleSlider
            isOn={side === 'black'}
            onToggle={(isBlack) => setSide(SIDE_BY_IS_BLACK[`${isBlack}`])}
            leftLabel={t('explore.side.white')}
            rightLabel={t('explore.side.black')}
            ariaLabel={t('explore.side.aria-label')}
          />
        </BoardStageHeader>
      }
      board={
        <BoardView
          orientation={side}
          fen={position.fen}
          onMove={didPlayMove}
          mover="both"
          arrowMoves={candidateMoves}
          highlightSquares={highlightSquares}
          boardStyleId={boardStyle}
          mark={null}
          evaluationBar={selectShownEvaluationBar(isEvaluationBarShown, evaluationReading, side)}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          <div className="flex items-center justify-between gap-3 shrink-0 min-h-11 -mt-3 -mb-4">
            <p className={PANEL_LINE_CLASS_BY_IS_NOTICE[`${notice !== null}`]} aria-live="polite">
              {notice ?? movePath}
            </p>
            {hasMoreMoves ? (
              <div className="relative z-1 shrink-0">
                <Button
                  label={allMovesLabel}
                  variant="quiet"
                  onActivate={() => setIsListOpen(true)}
                />
              </div>
            ) : null}
          </div>
          {position.isInBook ? null : (
            <p className="text-lg font-bold" role="status">
              {t('explore.out-of-book')}
            </p>
          )}
          <div className="flex flex-col">
            {listFirstCandidates(position).map((candidate) => (
              <ExplorerMoveRow
                key={candidate.moveUci}
                candidate={candidate}
                plyIndex={playedMovesUci.length}
                onPlay={didPlayMove}
              />
            ))}
          </div>
          <StageActions>
            <IconButton
              label={t('explore.back')}
              icon="undo"
              variant="outlined"
              isDisabled={playedMovesUci.length === 0}
              onActivate={() => showMoves(takeBackMove(playedMovesUci))}
            />
            <IconButton
              label={t('explore.reset')}
              icon="restart"
              variant="outlined"
              isDisabled={playedMovesUci.length === 0}
              onActivate={() => showMoves(NO_MOVES)}
            />
            <Button
              label={t('explore.add.action')}
              variant="primary"
              isDisabled={isAddBlocked}
              onActivate={addLine}
            />
          </StageActions>
          {isListOpen ? (
            <ExplorerMovesSheet
              title={allMovesLabel}
              groups={position.groups}
              plyIndex={playedMovesUci.length}
              side={side}
              boardStyle={boardStyle}
              onPlay={didPlayMove}
              onClose={() => setIsListOpen(false)}
            />
          ) : null}
        </>
      }
    />
  );
}
