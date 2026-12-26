import { use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardStage } from '@/components/atoms/BoardStage';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { GameOpeningNote } from '@/components/atoms/GameOpeningNote';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import { Panel } from '@/components/atoms/Panel';
import { StageActions } from '@/components/atoms/StageActions';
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
  type BlunderView,
  describeBookExit,
  findBlunderPosition,
  isAnalysisRunning,
  type GamePageState,
  listBlunderViews,
  listGameStepSquares,
  listGameSteps,
  selectAnsweredCardIds,
  selectArrowMoves,
  selectGamePageState,
  selectGameStep,
  selectPositionFen,
} from '@/games/game-page.core';
import { addDecksToBook, findBookExit } from '@/games/game-book.core';
import { describeGameOpening } from '@/games/game-opening.core';
import { readGameBookRequest, readOpeningIndexRequest } from '@/games/game-openings.setup';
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

interface GameBlundersProps {
  blunders: readonly BlunderView[];
  position: number;
  onShow: (position: number) => void;
}

function GameBlunders({ blunders, position, onShow }: GameBlundersProps) {
  const { t, i18n } = useTranslation();
  const shownBlunder = blunders.find(({ ply }) => ply === position);
  const previousPosition = findBlunderPosition(blunders, position, 'previous');
  const nextPosition = findBlunderPosition(blunders, position, 'next');

  function writeBlunder({ played, better }: BlunderView): string {
    const playedMove = selectLocalizedText(played, i18n.language);
    return better === null
      ? t('games.page.blunder-to-find', { played: playedMove })
      : t('games.page.blunder', {
          played: playedMove,
          better: selectLocalizedText(better.notation, i18n.language),
        });
  }

  return (
    <StepRow
      previous={{
        label: t('games.page.previous-blunder'),
        icon: 'chevrons-left',
        isDisabled: previousPosition === null,
        onActivate: () => onShow(previousPosition ?? position),
      }}
      next={{
        label: t('games.page.next-blunder'),
        icon: 'chevrons-right',
        isDisabled: nextPosition === null,
        onActivate: () => onShow(nextPosition ?? position),
      }}
    >
      <p role="status" className="font-bold leading-tight text-balance">
        {shownBlunder === undefined
          ? t('games.page.blunder-count', { count: blunders.length })
          : writeBlunder(shownBlunder)}
      </p>
    </StepRow>
  );
}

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
  const blunders = useMemo(
    () => listBlunderViews(game, analysis, selectAnsweredCardIds(events)),
    [game, analysis, events],
  );
  const exit = useMemo(
    () => findBookExit(game.movesUci, game.readerSide, addDecksToBook(listsBook, decks)),
    [game, listsBook, decks],
  );
  const bookExit = useMemo(() => describeBookExit(exit, steps, blunders), [exit, steps, blunders]);
  const state = selectGamePageState(
    game.id,
    analysis === undefined ? null : blunders,
    progress,
    isAsked,
  );
  const isRunning = isAnalysisRunning(state);
  const step = selectGameStep(steps, position);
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
          mark={null}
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
                {t('games.page.position', { position, total: steps.length })}
              </span>
            </p>
          </StepRow>
          {blunders.length === 0 ? null : (
            <GameBlunders blunders={blunders} position={position} onShow={setPosition} />
          )}
          {stateKey === null ? null : (
            <p role="status" className="leading-snug">
              {t(stateKey)}
            </p>
          )}
          {isRunning ? (
            <GameProgressBar
              label={t('games.analysis.progress-label')}
              share={selectGameShare(progress)}
            />
          ) : null}
          <div className="mt-auto">
            <GameOpeningNote
              name={opening.name ?? t('games.row.no-opening')}
              bookExit={bookExit}
              position={position}
              onShow={setPosition}
            />
          </div>
          <StageActions>
            <Action gameId={game.id} onAnalyse={askForAnalysis} />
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
