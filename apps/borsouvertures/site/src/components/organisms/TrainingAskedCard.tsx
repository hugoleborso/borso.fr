import type { ReviewOutcome } from '@domain/review-event.core';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import type { CoachMood } from '@/coach/coach-wording.core';
import { BoardView } from '@/components/atoms/BoardView';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { ShardBurst } from '@/components/atoms/ShardBurst';
import { TrainingPointsBurst } from '@/components/atoms/TrainingPointsBurst';
import { TrainingPoster } from '@/components/atoms/TrainingPoster';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import type { TrainingStepBodyProps } from '@/components/molecules/training-step-body.types';
import { TrainingChoicesBody } from '@/components/molecules/TrainingChoicesBody';
import { TrainingHeader } from '@/components/molecules/TrainingHeader';
import { TrainingMovesBody } from '@/components/molecules/TrainingMovesBody';
import { TrainingPromptRow } from '@/components/molecules/TrainingPromptRow';
import { TrainingSquaresBody } from '@/components/molecules/TrainingSquaresBody';
import { TrainingVerdict } from '@/components/molecules/TrainingVerdict';
import type { ComponentByKind, ValueByFlag } from '@/lib/componentTable.types';
import { slideCard } from '@/lib/motion.setup';
import { useBoardWidth } from '@/lib/viewport.hook';
import { uciToArrow } from '@/openings/uciSquare.utils';
import { useAppState } from '@/state/appState';
import type { TextRef, TrainingCard, TrainingStep } from '@/training/training-card.types';
import { trainingMachine } from '@/training/training-machine.setup';
import type { TrainingSnapshot } from '@/training/training-machine.types';
import { selectAskedStep } from '@/training/training-snapshot.core';
import {
  isBoardShaken,
  isPointsBurstShown,
  listAnswerArrows,
  listVerdictTexts,
  selectAnswerText,
  selectBoardMover,
  selectPromptBelowBoard,
  selectShardCount,
  selectShownVerdict,
  selectSquareTones,
  selectTrainingMark,
  type SquareTone,
} from '@/training/training-view.core';

// @FollowsBlueprint component-lookup-table
const STEP_BODY_BY_KIND: ComponentByKind<TrainingStep['kind'], TrainingStepBodyProps> = {
  choice: TrainingChoicesBody,
  moves: TrainingMovesBody,
  squares: TrainingSquaresBody,
};

const STYLE_BY_SQUARE_TONE: Record<SquareTone, CSSProperties> = {
  right: { backgroundColor: 'var(--color-verdict-right)' },
  wrong: { backgroundColor: 'var(--color-verdict-wrong)' },
};

const NAMED_SQUARE_STYLE: CSSProperties = {
  boxShadow: 'inset 0 0 0 4px var(--color-accent)',
};

const MOOD_BY_OUTCOME: Record<ReviewOutcome, CoachMood> = {
  recalled: 'happy',
  missed: 'worried',
};

const SHARD_REACH_SHARE = 0.5;

const BOARD_CLASS_BY_SHAKEN: ValueByFlag<string> = {
  true: 'flex flex-col animate-shake',
  false: 'flex flex-col',
};

interface TrainingAskedCardProps {
  card: TrainingCard;
  snapshot: TrainingSnapshot;
  readText: (ref: TextRef) => string;
  onLeave: () => void;
}

// @FollowsBlueprint organism-machine-bound
export function TrainingAskedCard({ card, snapshot, readText, onLeave }: TrainingAskedCardProps) {
  const { t } = useTranslation();
  const { boardStyle, isMoveSoundOn } = useAppState();
  const characterId = useCoachCharacterId();
  const boardWidth = useBoardWidth();
  const step = selectAskedStep(snapshot);
  if (step === null) return null;
  const { board } = card;
  const promptText = readText(step.prompt);
  const { stepOutcome } = snapshot;
  const verdictOutcome = selectShownVerdict(snapshot);
  const isBurstDue = isPointsBurstShown(snapshot);
  const isFlightDue = isBurstDue && verdictOutcome === null;
  const celebration = isBurstDue ? (
    <ShardBurst
      count={selectShardCount(snapshot.combo)}
      reachPixels={boardWidth * SHARD_REACH_SHARE}
    />
  ) : null;
  const coach = <CoachAvatar characterId={characterId} mood="calm" />;
  const isPromptSpoken = step.kind !== 'choice' && board !== null;
  const cardKey = String(snapshot.askNumber);
  const face = selectSkillFace(card.skill);
  const StepBody = STEP_BODY_BY_KIND[step.kind];
  const highlightSquares = Object.fromEntries<CSSProperties>([
    ...(board?.highlightSquares ?? []).map((square) => [square, NAMED_SQUARE_STYLE] as const),
    ...Object.entries(selectSquareTones(snapshot)).map(
      ([square, tone]) => [square, STYLE_BY_SQUARE_TONE[tone]] as const,
    ),
  ]);
  return (
    <div className="flex flex-col gap-2 -mx-4 px-4 overflow-x-clip lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-x-8 lg:items-start">
      <div className="lg:col-span-2">
        <TrainingHeader face={face} snapshot={snapshot} onLeave={onLeave} />
      </div>
      <div key={`board-${cardKey}`} ref={slideCard} className="relative flex flex-col">
        <div className={BOARD_CLASS_BY_SHAKEN[`${isBoardShaken(snapshot)}`]}>
          {board === null ? (
            <TrainingPoster
              coach={coach}
              text={promptText}
              size={boardWidth}
              fieldClass={face.fieldClass}
              celebration={celebration}
            />
          ) : (
            <BoardView
              orientation={board.orientation}
              fen={snapshot.fen}
              onMove={(uci) => trainingMachine.playMove(uci) === 'accepted'}
              mover={selectBoardMover(snapshot)}
              arrows={listAnswerArrows(snapshot).map((uci) => uciToArrow(uci))}
              highlightSquares={highlightSquares}
              boardStyleId={boardStyle}
              boardWidth={boardWidth}
              mark={selectTrainingMark(snapshot)}
              evaluationBar={null}
              isMoveSoundOn={isMoveSoundOn}
              arePiecesHidden={board.arePiecesHidden}
              celebration={celebration}
              onSquareTap={trainingMachine.tapSquare}
            />
          )}
        </div>
        {isFlightDue ? (
          <TrainingPointsBurst label={t('training.gain', { points: snapshot.gainedPoints })} />
        ) : null}
      </div>
      <div className="flex flex-col gap-2 w-full">
        <div key={`body-${cardKey}`} ref={slideCard} className="flex flex-col gap-2">
          <TrainingPromptRow
            coach={isPromptSpoken ? coach : null}
            prompt={selectPromptBelowBoard(card, promptText)}
            isAnswered={stepOutcome !== null}
            onShowAnswer={trainingMachine.showAnswer}
          />
          <StepBody
            card={card}
            step={step}
            snapshot={snapshot}
            readText={readText}
            onChooseAnswer={trainingMachine.chooseAnswer}
          />
        </div>
        {verdictOutcome === null ? null : (
          <TrainingVerdict
            coach={<CoachAvatar characterId={characterId} mood={MOOD_BY_OUTCOME[verdictOutcome]} />}
            isBesideBoardOnly={step.kind !== 'choice'}
            outcome={verdictOutcome}
            gainedPoints={snapshot.gainedPoints}
            answer={selectAnswerText(card, step, readText)}
            texts={listVerdictTexts(snapshot, readText)}
            sourceUrl={card.sourceUrl}
            onNext={trainingMachine.advance}
          />
        )}
      </div>
    </div>
  );
}
