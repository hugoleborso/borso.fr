import type { ReviewOutcome } from '@domain/review-event.core';
import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import type { CoachMood } from '@/coach/coach-wording.core';
import { BoardStage, type StagePanelNeed } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ShardBurst } from '@/components/atoms/ShardBurst';
import { TrainingPointsBurst } from '@/components/atoms/TrainingPointsBurst';
import { SpokenText } from '@/components/atoms/SpokenText';
import { TrainingPoster } from '@/components/atoms/TrainingPoster';
import { TrainingPrompt } from '@/components/atoms/TrainingPrompt';
import { TrainingShowButton } from '@/components/atoms/TrainingShowButton';
import { TrainingTurnLine } from '@/components/atoms/TrainingTurnLine';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import type { TrainingStepBodyProps } from '@/components/molecules/training-step-body.types';
import { TrainingChoicesBody } from '@/components/molecules/TrainingChoicesBody';
import { TrainingHeader } from '@/components/molecules/TrainingHeader';
import { TrainingPromptRow } from '@/components/atoms/TrainingPromptRow';
import { TrainingSquaresBody } from '@/components/molecules/TrainingSquaresBody';
import { TrainingVerdict } from '@/components/molecules/TrainingVerdict';
import type { ComponentByKind, ValueByFlag } from '@/lib/componentTable.types';
import { slideCard } from '@/lib/motion.setup';
import { useAppState } from '@/state/appState';
import type { Skill, TextRef, TrainingCard, TrainingStep } from '@/training/training-card.types';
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
  selectPromptView,
  selectShardCount,
  selectShownVerdict,
  selectSquareTones,
  selectTrainingMark,
  type SquareTone,
  TURN_KEY_BY_SIDE,
} from '@/training/training-view.core';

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

const PANEL_NEED_BY_SKILL: Record<Skill, StagePanelNeed> = {
  tactics: 'small',
  endgames: 'large',
  openings: 'large',
  patterns: 'small',
  strategy: 'small',
  words: 'medium',
  vision: 'small',
  reflex: 'small',
  blunders: 'small',
};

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
  const step = selectAskedStep(snapshot);
  if (step === null) return null;
  const { board } = card;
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
  const highlightSquares = Object.fromEntries<CSSProperties>([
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
    <BoardStage
      label={t(face.nameKey)}
      panelNeed={PANEL_NEED_BY_SKILL[card.skill]}
      header={<TrainingHeader face={face} snapshot={snapshot} onLeave={onLeave} />}
      board={
        <div key={`board-${cardKey}`} ref={slideCard} className="relative flex flex-col shrink-0">
          <div className={BOARD_CLASS_BY_SHAKEN[`${isBoardShaken(snapshot)}`]}>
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
                fen={snapshot.fen}
                onMove={(uci) => trainingMachine.playMove(uci) === 'accepted'}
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
          </div>
          {isFlightDue ? (
            <TrainingPointsBurst label={t('training.gain', { points: snapshot.gainedPoints })} />
          ) : null}
        </div>
      }
      panel={
        <>
          <div
            key={`body-${cardKey}`}
            ref={slideCard}
            inert={verdictOutcome !== null}
            className="flex flex-col flex-1 gap-2 min-h-0 transition-opacity inert:opacity-0"
          >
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
              action={board === null ? null : showButton}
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
              texts={listVerdictTexts(snapshot, readText)}
              sourceUrl={card.sourceUrl}
              onNext={trainingMachine.advance}
            />
          )}
        </>
      }
    />
  );
}
