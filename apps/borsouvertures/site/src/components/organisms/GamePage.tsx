import { use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { GameOpeningNote } from '@/components/atoms/GameOpeningNote';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import { GameStatus } from '@/components/atoms/GameStatus';
import { selectGradeLook } from '@/components/atoms/grade-look.core';
import { Panel } from '@/components/atoms/Panel';
import { StageActions } from '@/components/atoms/StageActions';
import { GameBlunders } from '@/components/molecules/GameBlunders';
import { GameHeader } from '@/components/molecules/GameHeader';
import { StepRow } from '@/components/molecules/StepRow';
import { PAGE_STATE_KEY_BY_STATE } from '@/components/molecules/game-labels.core';
import { moveLineStepPosition } from '@/decks/line-stepper.utils';
import type { BuiltDeck } from '@/decks/deck.utils';
import { readGameAnalysesRequest, useGameAnalyses } from '@/games/game-analyses.store';
import { analyseGame, stopGameAnalysis } from '@/games/game-analysis.setup';
import { useGameAnalysisProgress } from '@/games/game-analysis.store';
import { selectGameShare } from '@/games/game-analysis-view.core';
import {
  describeBookExit,
  isAnalysisRunning,
  type GamePageState,
  listBlundersOutOfBook,
  listBlunderViews,
  listGameStepSquares,
  listGameSteps,
  selectAnsweredCardIds,
  selectArrowMoves,
  selectGamePageState,
  selectGameStep,
  selectPositionFen,
} from '@/games/game-page.core';
import { addDecksToBook, countBookPlies, findBookExit } from '@/games/game-book.core';
import {
  isGradingOffered,
  listGradeCounts,
  projectShownGrades,
  selectShownGrade,
} from '@/games/game-grades.core';
import { formatLineName } from '@/decks/move-notation.utils';
import { describeGameOpening } from '@/games/game-opening.core';
import { readGameBookRequest, readOpeningIndexRequest } from '@/games/game-openings.setup';
import { dropBookBlunders } from '@/games/replayable-analyses.core';
import type { PlayedGame } from '@/games/played-game.types';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import type { ComponentByKind } from '@/lib/componentTable.types';
import { openScreen } from '@/navigation/navigation.store';
import { readReviewLogRequest, useReviewLog } from '@/review/review-log.store';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';
import { selectLocalizedText } from '@/training/training-view.core';
import type { AppScreenProps } from './screen.types';

function openGames(): void {
  openScreen({ kind: 'games' });
}

function isBoardMoveAccepted(): boolean {
  return false;
}

interface GameActionProps {
  gameId: string;
  onAnalyse: () => void;
}

function AnalyseAction({ onAnalyse }: GameActionProps) {
  const { t } = useTranslation();
  return <Button label={t('games.page.analyse')} variant="primary" onActivate={onAnalyse} />;
}

function RetryAction({ onAnalyse }: GameActionProps) {
  const { t } = useTranslation();
  return <Button label={t('games.page.retry')} variant="primary" onActivate={onAnalyse} />;
}

function StopAction() {
  const { t } = useTranslation();
  return <Button label={t('games.analysis.stop')} onActivate={stopGameAnalysis} />;
}

function GradeAction({ onAnalyse }: Pick<GameActionProps, 'onAnalyse'>) {
  const { t } = useTranslation();
  return <Button label={t('games.page.grade-moves')} onActivate={onAnalyse} />;
}

function ReplayAction({ gameId }: GameActionProps) {
  const { t } = useTranslation();
  return (
    <Button
      label={t('games.page.replay')}
      variant="primary"
      onActivate={() => openScreen({ kind: 'training-session', skill: 'blunders', gameId })}
    />
  );
}

// @FollowsBlueprint component-lookup-table
const ACTION_BY_STATE: ComponentByKind<GamePageState, GameActionProps> = {
  'not-analysed': AnalyseAction,
  'next-in-line': StopAction,
  running: StopAction,
  failed: RetryAction,
  'nothing-to-replay': EmptySlot,
  'to-replay': ReplayAction,
};

interface ShownGameProps {
  game: PlayedGame;
  decks: readonly BuiltDeck[];
}

function ShownGame({ game, decks }: ShownGameProps) {
  const { t, i18n } = useTranslation();
  const { boardStyle, isMoveSoundOn } = useAppState();
  const progress = useGameAnalysisProgress();
  const { events } = useReviewLog();
  const listsBook = use(readGameBookRequest());
  const analysis = useGameAnalyses().find(({ id }) => id === game.id);
  const [position, setPosition] = useState(0);
  const [isAsked, setIsAsked] = useState(false);
  const opening = describeGameOpening(game, use(readOpeningIndexRequest()));
  const steps = useMemo(() => listGameSteps(game.movesUci), [game.movesUci]);
  const book = useMemo(() => addDecksToBook(listsBook, decks), [listsBook, decks]);
  const bookPlies = useMemo(() => countBookPlies(game.movesUci, book), [game, book]);
  const replays = useMemo(() => {
    const answeredCardIds = selectAnsweredCardIds(events);
    const replayable = analysis && dropBookBlunders(game, analysis, book, answeredCardIds);
    return listBlunderViews(game, replayable, answeredCardIds);
  }, [game, analysis, book, events]);
  const blunders = useMemo(
    () => listBlundersOutOfBook(replays, analysis, bookPlies),
    [replays, analysis, bookPlies],
  );
  const exit = useMemo(() => findBookExit(game.movesUci, game.readerSide, book), [game, book]);
  const grades = useMemo(() => projectShownGrades(analysis, bookPlies), [analysis, bookPlies]);
  const bookExit = useMemo(() => describeBookExit(exit, steps, blunders), [exit, steps, blunders]);
  const state = selectGamePageState(
    game.id,
    analysis === undefined ? null : replays,
    progress,
    isAsked && grades === null,
  );
  const isRunning = isAnalysisRunning(state);
  const step = selectGameStep(steps, position);
  const grade = selectShownGrade(grades, position);
  const gradeCounts = listGradeCounts(grades, game.readerSide, position);
  const isGradingWaiting = isGradingOffered(state, grades);
  const { theme } = getBoardAppearance(boardStyle);
  const Action = ACTION_BY_STATE[state];
  const stateKey = PAGE_STATE_KEY_BY_STATE[state];

  function askForAnalysis(): void {
    setIsAsked(true);
    void analyseGame(game.id);
  }

  function moveBy(control: 'previous' | 'next'): void {
    setPosition(moveLineStepPosition(position, control, steps.length));
  }

  return (
    <BoardStage
      label={t('games.row.opponent', { name: game.opponentName, rating: game.opponentRating })}
      header={<GameHeader game={game} onBack={openGames} />}
      board={
        <BoardView
          orientation={game.readerSide}
          fen={selectPositionFen(steps, position)}
          onMove={isBoardMoveAccepted}
          mover="none"
          arrowMoves={selectArrowMoves(blunders, bookExit, position)}
          highlightSquares={buildHighlightStyles(listGameStepSquares(step), theme)}
          boardStyleId={boardStyle}
          mark={step === null || grade === null ? null : { tone: grade, square: step.toSquare }}
          evaluationBar={null}
          isMoveSoundOn={isMoveSoundOn}
        />
      }
      panel={
        <>
          <StepRow
            previous={{
              label: t('games.page.previous'),
              icon: 'chevron-left',
              isDisabled: position === 0,
              onActivate: () => moveBy('previous'),
            }}
            next={{
              label: t('games.page.next'),
              icon: 'chevron-right',
              isDisabled: position === steps.length,
              onActivate: () => moveBy('next'),
            }}
          >
            <p className="flex flex-col items-center" aria-live="polite">
              <span className="font-bold leading-5">
                {step === null
                  ? t('games.page.start')
                  : selectLocalizedText(step.notation, i18n.language)}
              </span>
              <span className="text-sm leading-5 text-ink-muted tabular-nums">
                {grade === null
                  ? t('games.page.position', { position, total: steps.length })
                  : t('games.page.graded-position', {
                      grade: t(selectGradeLook(grade).labelKey),
                      position,
                      total: steps.length,
                    })}
              </span>
            </p>
          </StepRow>
          <GameBlunders
            blunders={blunders}
            counts={gradeCounts}
            position={position}
            onShow={setPosition}
          />
          <div className="mt-auto">
            <GameOpeningNote
              name={formatLineName(opening.name ?? t('games.row.no-opening'), i18n.language)}
              bookExit={bookExit}
              position={position}
              onShow={setPosition}
            />
          </div>
          <StageActions>
            {stateKey === null ? null : (
              <GameStatus
                text={t(stateKey)}
                variant={state === 'not-analysed' ? 'spoken' : 'shown'}
              >
                {isRunning ? (
                  <GameProgressBar
                    label={t('games.analysis.progress-label')}
                    share={selectGameShare(progress)}
                  />
                ) : null}
              </GameStatus>
            )}
            <Action gameId={game.id} onAnalyse={askForAnalysis} />
            {isGradingWaiting ? <GradeAction onAnalyse={askForAnalysis} /> : null}
          </StageActions>
        </>
      }
    />
  );
}

// @FollowsBlueprint organism-table-dispatch
export function GamePage({ decks, gameId }: AppScreenProps) {
  const { t } = useTranslation();
  use(readPlayedGamesRequest());
  use(readGameAnalysesRequest());
  use(readReviewLogRequest());
  const game = usePlayedGames().find(({ id }) => id === gameId);
  if (game === undefined) {
    return (
      <Panel title={t('games.page.missing.title')}>
        <p>{t('games.page.missing.message')}</p>
        <Button label={t('games.page.back')} variant="primary" onActivate={openGames} />
      </Panel>
    );
  }
  return <ShownGame key={game.id} game={game} decks={decks} />;
}
