import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import type { IconName } from '@/components/atoms/Icon';
import { SectionTabs } from '@/components/atoms/SectionTabs';
import { StageActions } from '@/components/atoms/StageActions';
import { StepChips } from '@/components/atoms/StepChips';
import { TabPanel } from '@/components/atoms/TabPanel';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { IconButton, type IconButtonVariant } from '@/components/molecules/IconButton';
import {
  isLineStepControlBlocked,
  type LineStepControl,
  moveLineStepPosition,
} from '@/decks/line-stepper.utils';
import { useStockfishEvaluation } from '@/lib/queries/stockfish-evaluation.queries';
import { selectShownEvaluationBar } from '@/opponent/stockfish-evaluation.core';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';
import {
  type AnalysedCard,
  type AnalysisLine,
  type AnalysisLineId,
  type CardAnalysis,
  isAnalysisChanged,
  playAnalysisMove,
  restoreAnalysisLine,
  selectAnalysisView,
} from '@/training/card-analysis.core';
import { selectLocalizedText } from '@/training/training-view.core';

const BOARD_ID = 'analysis-board';
const TABS_ID = 'card-analysis';
const NO_ARROWS: readonly string[] = [];

const LABEL_KEY_BY_LINE = {
  played: 'training.analysis.played',
  solution: 'training.analysis.solution',
} as const satisfies Record<AnalysisLineId, string>;

const STEP_CONTROLS = ['previous', 'next'] as const satisfies readonly LineStepControl[];

// @FollowsBlueprint component-lookup-table
const STEP_CONTROL_LOOK = {
  previous: { icon: 'chevron-left', variant: 'outlined', labelKey: 'training.analysis.previous' },
  next: { icon: 'chevron-right', variant: 'primary', labelKey: 'training.analysis.next' },
} as const satisfies Record<
  (typeof STEP_CONTROLS)[number],
  { icon: IconName; variant: IconButtonVariant; labelKey: string }
>;

interface CardAnalysisScreenProps {
  analysedCard: AnalysedCard;
  onLeave: () => void;
}

// @FollowsBlueprint organism-history-one-page-at-a-time
export function CardAnalysisScreen({ analysedCard, onLeave }: CardAnalysisScreenProps) {
  const { t, i18n } = useTranslation();
  const { boardStyle, isEvaluationBarShown, isMoveSoundOn } = useAppState();
  const { lines, orientation, openingPosition } = analysedCard;
  const [, otherLine] = lines;
  const [line, setLine] = useState<AnalysisLine>(lines[0]);
  const [analysis, setAnalysis] = useState<CardAnalysis>({
    movesUci: line.movesUci,
    position: openingPosition,
  });
  const { fen, leadingSquares, shownMoves } = selectAnalysisView(analysedCard, analysis);
  const evaluationReading = useStockfishEvaluation(fen, isEvaluationBarShown);
  const { theme } = getBoardAppearance(boardStyle);
  const { position } = analysis;
  const moveCount = analysis.movesUci.length;

  function showPosition(nextPosition: number): void {
    setAnalysis({ ...analysis, position: nextPosition });
  }

  function restoreLine(restoredLine: AnalysisLine): void {
    setLine(restoredLine);
    setAnalysis(restoreAnalysisLine(restoredLine));
  }

  function didPlayMove(uci: string): boolean {
    const nextAnalysis = playAnalysisMove(fen, analysis, uci);
    if (nextAnalysis === null) return false;
    setAnalysis(nextAnalysis);
    return true;
  }

  const chips = (
    <StepChips
      steps={shownMoves.map((move) => ({
        position: move.position,
        label: selectLocalizedText(move.notation, i18n.language),
        isCurrent: move.isCurrent,
      }))}
      onSelect={showPosition}
    />
  );

  return (
    <BoardStage
      label={t('training.analysis.title')}
      header={
        <BoardStageHeader
          exitLabel={t('training.analysis.leave')}
          exitIcon="chevron-left"
          onExit={onLeave}
        >
          <h2 className="text-base font-bold leading-tight">{t('training.analysis.title')}</h2>
        </BoardStageHeader>
      }
      board={
        <BoardView
          boardId={BOARD_ID}
          orientation={orientation}
          fen={fen}
          onMove={didPlayMove}
          mover="both"
          arrowMoves={NO_ARROWS}
          highlightSquares={buildHighlightStyles(leadingSquares, theme)}
          boardStyleId={boardStyle}
          mark={null}
          evaluationBar={selectShownEvaluationBar(
            isEvaluationBarShown,
            evaluationReading,
            orientation,
          )}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          {otherLine === undefined ? (
            chips
          ) : (
            <>
              <SectionTabs
                tabs={lines.map(({ id }) => ({ id, label: t(LABEL_KEY_BY_LINE[id]) }))}
                selectedId={line.id}
                ariaLabel={t('training.analysis.lines')}
                idPrefix={TABS_ID}
                onSelect={(id) => {
                  restoreLine(lines.find((candidate) => candidate.id === id) ?? line);
                }}
              />
              {lines.map(({ id }) => (
                <TabPanel key={id} idPrefix={TABS_ID} tabId={id} isSelected={id === line.id}>
                  {id === line.id ? chips : null}
                </TabPanel>
              ))}
            </>
          )}
          <StageActions>
            <IconButton
              label={t('training.analysis.restore')}
              icon="restart"
              variant="outlined"
              isDisabled={!isAnalysisChanged(analysis, line)}
              onActivate={() => restoreLine(line)}
            />
            {STEP_CONTROLS.map((control) => (
              <IconButton
                key={control}
                label={t(STEP_CONTROL_LOOK[control].labelKey)}
                icon={STEP_CONTROL_LOOK[control].icon}
                variant={STEP_CONTROL_LOOK[control].variant}
                isDisabled={isLineStepControlBlocked(position, control, moveCount)}
                onActivate={() => showPosition(moveLineStepPosition(position, control, moveCount))}
              />
            ))}
          </StageActions>
        </>
      }
    />
  );
}
