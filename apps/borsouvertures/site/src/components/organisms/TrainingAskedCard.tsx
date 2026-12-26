import type { ReviewOutcome } from '@domain/review-event.core';
import { type CSSProperties, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import type { CoachMood } from '@/coach/coach-wording.core';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ShardBurst } from '@/components/atoms/ShardBurst';
import { TrainingHiddenMoves } from '@/components/atoms/TrainingHiddenMoves';
import { TrainingPointsBurst } from '@/components/atoms/TrainingPointsBurst';
import { SpokenText } from '@/components/atoms/SpokenText';
import { TrainingPoster } from '@/components/atoms/TrainingPoster';
import { TrainingPrompt } from '@/components/atoms/TrainingPrompt';
import { TrainingShowButton } from '@/components/atoms/TrainingShowButton';
import { TrainingTurnLine } from '@/components/atoms/TrainingTurnLine';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import type { TrainingStepBodyProps } from '@/components/molecules/training-step-body.types';
import { ReplayArrows } from '@/components/molecules/ReplayArrows';
import { TrainingChoicesBody } from '@/components/molecules/TrainingChoicesBody';
import { TrainingHeader } from '@/components/molecules/TrainingHeader';
import { TrainingPromptRow } from '@/components/atoms/TrainingPromptRow';
import { TrainingSquaresBody } from '@/components/molecules/TrainingSquaresBody';
import { TrainingVerdict } from '@/components/molecules/TrainingVerdict';
import type { ComponentByKind, ValueByFlag } from '@/lib/componentTable.types';
import { slideCard } from '@/lib/motion.setup';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';
import { selectAnalysedCard } from '@/training/card-analysis.core';
import {
  type ReplayStep,
  selectLandedStep,
  selectReplayView,
} from '@/training/opening-replay.core';
import type { TextRef, TrainingCard, TrainingStep } from '@/training/training-card.types';
import { trainingMachine } from '@/training/training-machine.setup';
import type { TrainingSnapshot } from '@/training/training-machine.types';
import { selectAskedStep } from '@/training/training-snapshot.core';
import {
  isPointsBurstShown,
  listAnswerArrows,
  listVerdictTexts,
  selectAnswerText,
  selectBoardMover,
  selectPromptView,
  selectShardCount,
  selectShownVerdict,
  selectSquareTones,
  selectTrainingMark,
  type SquareTone,
  TURN_KEY_BY_SIDE,
} from '@/training/training-view.core';
import { CardAnalysisScreen } from './CardAnalysisScreen';

// @FollowsBlueprint component-lookup-table
const STEP_BODY_BY_KIND: ComponentByKind<TrainingStep['kind'], TrainingStepBodyProps> = {
  choice: TrainingChoicesBody,
  moves: EmptySlot,
  squares: TrainingSquaresBody,
};

const STYLE_BY_SQUARE_TONE: Record<SquareTone, CSSProperties> = {
  right: {
    backgroundColor: 'var(--color-verdict-right)',
    boxShadow: 'inset 0 0 0 4px var(--color-accent)',
  },
  wrong: { backgroundColor: 'var(--color-verdict-wrong)' },
};

const NAMED_SQUARE_STYLE: CSSProperties = {
  boxShadow: 'inset 0 0 0 4px var(--color-accent)',
};

const MOOD_BY_OUTCOME: Record<ReviewOutcome, CoachMood> = {
  recalled: 'happy',
  missed: 'worried',
};

const STAGE_STYLE_BY_COVERED: ValueByFlag<CSSProperties> = {
  true: { visibility: 'hidden' },
  false: {},
};

const QUESTION_CLASS =
  'flex flex-col flex-1 gap-2 min-h-0 transition-opacity inert:opacity-0 portrait:short:-mt-5 ' +
  "portrait:short:before:basis-3 portrait:short:before:shrink-999 portrait:short:before:content-['']";

const SCREEN_CLASS_BY_LONG_NAMES: ValueByFlag<string> = {
  true:
    'relative ' +
    'portrait:[--spacing-stage-panel:calc(15rem_+_max(0px,23.4375rem_-_100vw)_*_0.8)]',
  false: 'relative',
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
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [replayStep, setReplayStep] = useState<ReplayStep | null>(null);
  const step = selectAskedStep(snapshot);
  if (step === null) return null;
  const { board } = card;
  const analysedCard = selectAnalysedCard(card, snapshot);
  const prompt = selectPromptView(card, step, readText);
  const { stepOutcome } = snapshot;
  const verdictOutcome = selectShownVerdict(snapshot);
  const isBurstDue = isPointsBurstShown(snapshot);
  const isFlightDue = isBurstDue && verdictOutcome === null;
  const celebration = isBurstDue ? <ShardBurst count={selectShardCount(snapshot.combo)} /> : null;
  const coach = <CoachAvatar characterId={characterId} mood="calm" />;
  const cardKey = String(snapshot.askNumber);
  const face = selectSkillFace(card.skill);
  const StepBody = STEP_BODY_BY_KIND[step.kind];
  const replay = selectReplayView(snapshot, replayStep);
  const { theme } = getBoardAppearance(boardStyle);
  const highlightSquares = Object.fromEntries<CSSProperties>([
    ...Object.entries(buildHighlightStyles(replay.leadingSquares, theme)),
    ...(board?.highlightSquares ?? []).map((square) => [square, NAMED_SQUARE_STYLE] as const),
    ...Object.entries(selectSquareTones(snapshot)).map(
      ([square, tone]) => [square, STYLE_BY_SQUARE_TONE[tone]] as const,
    ),
  ]);
  const showButton = (
    <TrainingShowButton
      label={t('training.show')}
      isDisabled={stepOutcome !== null}
      onActivate={trainingMachine.showAnswer}
    />
  );
  const { arrows } = replay;
  const actions = (
    <>
      {arrows === null ? null : (
        <ReplayArrows
          previousPosition={arrows.previousPosition}
          nextPosition={arrows.nextPosition}
          isLastMoveLanding={arrows.isLastMoveLanding}
          onLanded={() => setReplayStep(selectLandedStep(snapshot))}
          onShow={(position) => setReplayStep({ askNumber: snapshot.askNumber, position })}
        />
      )}
      {showButton}
    </>
  );
  const turnLine =
    prompt.turnSide === null ? null : (
      <TrainingTurnLine
        side={prompt.turnSide}
        label={t(TURN_KEY_BY_SIDE[prompt.turnSide])}
        spoken={prompt.text === null ? prompt.spoken : null}
        isDiscEnoughWhenShort={step.kind === 'choice'}
      />
    );
  const question =
    prompt.text === null ? null : (
      <TrainingPrompt
        text={prompt.text}
        spoken={prompt.spoken}
        isShort={prompt.size === 'display'}
      />
    );
  return (
    <div className={SCREEN_CLASS_BY_LONG_NAMES[`${card.skill === 'openings'}`]}>
      <div style={STAGE_STYLE_BY_COVERED[`${isAnalysing}`]}>
        <BoardStage
          label={t(face.nameKey)}
          header={<TrainingHeader face={face} snapshot={snapshot} onLeave={onLeave} />}
          board={
            <div
              key={`board-${cardKey}`}
              ref={slideCard}
              className="relative flex flex-col shrink-0"
            >
              {board === null ? (
                <TrainingPoster
                  coach={coach}
                  prompt={<SpokenText text={prompt.text ?? ''} spoken={prompt.spoken} />}
                  isPromptLong={prompt.size === 'long'}
                  action={showButton}
                  fieldClass={face.fieldClass}
                  celebration={celebration}
                />
              ) : (
                <BoardView
                  orientation={board.orientation}
                  fen={replay.fen}
                  onMove={(uci) => trainingMachine.playMove(uci) === 'accepted'}
                  onQueuedMove={(uci) => trainingMachine.playQueuedMove(uci) === 'accepted'}
                  mover={selectBoardMover(snapshot)}
                  arrowMoves={listAnswerArrows(snapshot)}
                  highlightSquares={highlightSquares}
                  boardStyleId={boardStyle}
                  mark={selectTrainingMark(snapshot)}
                  evaluationBar={null}
                  isMoveSoundOn={isMoveSoundOn}
                  arePiecesHidden={board.arePiecesHidden}
                  celebration={celebration}
                  onSquareTap={trainingMachine.tapSquare}
                />
              )}
              {isFlightDue ? (
                <TrainingPointsBurst
                  label={t('training.gain', { points: snapshot.gainedPoints })}
                />
              ) : null}
            </div>
          }
          panel={
            <>
              <div
                key={`body-${cardKey}`}
                ref={slideCard}
                inert={verdictOutcome !== null}
                className={QUESTION_CLASS}
              >
                {prompt.hiddenMoves === null ? null : (
                  <TrainingHiddenMoves
                    label={t('training.in-your-head')}
                    moves={prompt.hiddenMoves}
                  />
                )}
                <TrainingPromptRow
                  coach={step.kind === 'choice' ? null : coach}
                  prompt={
                    board === null ? null : (
                      <>
                        {question}
                        {turnLine}
                      </>
                    )
                  }
                  action={board === null ? null : actions}
                >
                  <StepBody
                    card={card}
                    step={step}
                    snapshot={snapshot}
                    readText={readText}
                    onChooseAnswer={trainingMachine.chooseAnswer}
                  />
                </TrainingPromptRow>
              </div>
              {verdictOutcome === null ? null : (
                <TrainingVerdict
                  coach={
                    <CoachAvatar characterId={characterId} mood={MOOD_BY_OUTCOME[verdictOutcome]} />
                  }
                  outcome={verdictOutcome}
                  gainedPoints={snapshot.gainedPoints}
                  answer={selectAnswerText(card, step, readText)}
                  hiddenMoves={prompt.hiddenMoves}
                  texts={listVerdictTexts(snapshot, readText)}
                  sourceUrl={card.sourceUrl}
                  onAnalyse={analysedCard === null ? null : () => setIsAnalysing(true)}
                  onNext={trainingMachine.advance}
                />
              )}
            </>
          }
        />
      </div>
      {analysedCard !== null && isAnalysing ? (
        <div className="absolute inset-0">
          <CardAnalysisScreen analysedCard={analysedCard} onLeave={() => setIsAnalysing(false)} />
        </div>
      ) : null}
    </div>
  );
}
