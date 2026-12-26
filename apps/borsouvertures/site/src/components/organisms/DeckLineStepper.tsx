import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import type { IconName } from '@/components/atoms/Icon';
import { StageActions } from '@/components/atoms/StageActions';
import { BoardStageHeader } from '@/components/molecules/BoardStageHeader';
import { IconButton, type IconButtonVariant } from '@/components/molecules/IconButton';
import { IdeaPanel } from '@/components/molecules/IdeaPanel';
import { LineStepCaption } from '@/components/molecules/LineStepCaption';
import { listLineSteps } from '@/decks/card.core';
import type { BuiltDeck, BuiltDeckLine, Idea } from '@/decks/deck.utils';
import { formatLineName } from '@/decks/move-notation.utils';
import {
  isLineStepControlBlocked,
  isReaderStep,
  LINE_START_POSITION,
  type LineStepControl,
  listStepSquares,
  moveLineStepPosition,
  selectLineStep,
  selectLineStepFen,
} from '@/decks/line-stepper.utils';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { useStockfishEvaluation } from '@/lib/queries/stockfish-evaluation.queries';
import { selectShownEvaluationBar } from '@/opponent/stockfish-evaluation.core';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';

const NO_ARROWS: readonly string[] = [];

const STEP_CONTROLS = [
  'first',
  'previous',
  'next',
  'last',
] as const satisfies readonly LineStepControl[];

const STEP_CONTROL_LOOK = {
  first: { icon: 'chevrons-left', variant: 'outlined', labelKey: 'decks.line-stepper.first' },
  previous: { icon: 'chevron-left', variant: 'outlined', labelKey: 'decks.line-stepper.previous' },
  next: { icon: 'chevron-right', variant: 'primary', labelKey: 'decks.line-stepper.next' },
  last: { icon: 'chevrons-right', variant: 'outlined', labelKey: 'decks.line-stepper.last' },
} as const satisfies Record<
  LineStepControl,
  { icon: IconName; variant: IconButtonVariant; labelKey: string }
>;

// @FollowsBlueprint component-lookup-table
const IDEA_BY_READER_STEP: ComponentByFlag<{ idea: Idea | null }> = {
  true: IdeaPanel,
  false: EmptySlot,
};

function isBoardMoveAccepted(): boolean {
  return false;
}

interface DeckLineStepperProps {
  deck: BuiltDeck;
  line: BuiltDeckLine;
  onClose: () => void;
}

// @FollowsBlueprint organism-history-one-page-at-a-time
export function DeckLineStepper({ deck, line, onClose }: DeckLineStepperProps) {
  const { t, i18n } = useTranslation();
  const lineName = formatLineName(line.name, i18n.language);
  const { boardStyle, isEvaluationBarShown, isMoveSoundOn } = useAppState();
  const [position, setPosition] = useState(LINE_START_POSITION);
  const steps = listLineSteps(deck, line);
  const step = selectLineStep(steps, position);
  const fen = selectLineStepFen(steps, position);
  const evaluationReading = useStockfishEvaluation(fen, isEvaluationBarShown);
  const { theme } = getBoardAppearance(boardStyle);
  const IdeaSlot = IDEA_BY_READER_STEP[`${isReaderStep(step, deck.side)}`];
  return (
    <BoardStage
      label={lineName}
      header={
        <BoardStageHeader
          exitLabel={t('decks.line-stepper.back')}
          exitIcon="chevron-left"
          onExit={onClose}
        >
          <h3 className="flex-1 min-w-0 text-base font-bold leading-tight line-clamp-2">
            {lineName}
          </h3>
        </BoardStageHeader>
      }
      board={
        <BoardView
          orientation={deck.side}
          fen={fen}
          onMove={isBoardMoveAccepted}
          mover="none"
          arrowMoves={NO_ARROWS}
          highlightSquares={buildHighlightStyles(listStepSquares(step), theme)}
          boardStyleId={boardStyle}
          mark={null}
          evaluationBar={selectShownEvaluationBar(
            isEvaluationBarShown,
            evaluationReading,
            deck.side,
          )}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          <LineStepCaption step={step} position={position} stepCount={steps.length} />
          <IdeaSlot idea={step?.idea ?? null} />
          <StageActions>
            {STEP_CONTROLS.map((control) => (
              <IconButton
                key={control}
                label={t(STEP_CONTROL_LOOK[control].labelKey)}
                icon={STEP_CONTROL_LOOK[control].icon}
                variant={STEP_CONTROL_LOOK[control].variant}
                isDisabled={isLineStepControlBlocked(position, control, steps.length)}
                onActivate={() =>
                  setPosition(moveLineStepPosition(position, control, steps.length))
                }
              />
            ))}
          </StageActions>
        </>
      }
    />
  );
}
