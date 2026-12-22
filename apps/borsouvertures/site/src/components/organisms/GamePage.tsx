import { use, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Arrow } from 'react-chessboard';
import { ActionBar } from '@/components/atoms/ActionBar';
import { buildHighlightStyles } from '@/components/atoms/board-square-styles.utils';
import { BoardView } from '@/components/atoms/BoardView';
import { Button } from '@/components/atoms/Button';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ExternalLink } from '@/components/atoms/ExternalLink';
import { GameProgressBar } from '@/components/atoms/GameProgressBar';
import { GameFullName } from '@/components/atoms/GameFullName';
import { Panel } from '@/components/atoms/Panel';
import { GameBlunderRow } from '@/components/molecules/GameBlunderRow';
import { GameHeader } from '@/components/molecules/GameHeader';
import { PAGE_STATE_KEY_BY_STATE, SITE_KEY_BY_SITE } from '@/components/molecules/game-labels.core';
import { IconButton } from '@/components/molecules/IconButton';
import { moveLineStepPosition } from '@/decks/line-stepper.utils';
import { readGameAnalysesRequest, useGameAnalyses } from '@/games/game-analyses.store';
import { analyseGame, stopGameAnalysis } from '@/games/game-analysis.setup';
import { useGameAnalysisProgress } from '@/games/game-analysis.store';
import { selectGameShare } from '@/games/game-analysis-view.core';
import { selectRecalledCardIds } from '@/games/game-list.core';
import { showPageFromTheTop } from '@/games/game-list-place.store';
import {
  type BlunderView,
  type GamePageState,
  type GameStep,
  listBlunderViews,
  listGameStepSquares,
  listGameSteps,
  selectGamePageState,
  selectGameStep,
  selectPositionFen,
} from '@/games/game-page.core';
import type { PlayedGame } from '@/games/played-game.types';
import { readPlayedGamesRequest, usePlayedGames } from '@/games/played-games.store';
import type { ComponentByKind } from '@/lib/componentTable.types';
import { useBoardWidth } from '@/lib/viewport.hook';
import { openScreen } from '@/navigation/navigation.store';
import { uciToArrow } from '@/openings/uciSquare.utils';
import { readReviewLogRequest, useReviewLog } from '@/review/review-log.store';
import { useAppState } from '@/state/appState';
import { getBoardAppearance } from '@/theme/boardAppearance';
import { selectLocalizedText } from '@/training/training-view.core';
import type { AppScreenProps } from './screen.types';

const PLAYED_ARROW_COLOUR = 'var(--color-arrow-played)';
const BETTER_ARROW_COLOUR = 'var(--color-arrow-better)';
const OUTLINED_ARROWS_CLASS =
  'contents [&_path[marker-end]]:opacity-90 [&_svg:has(>path[marker-end])]:[filter:drop-shadow(0_0_1px_#ffffff)_drop-shadow(0_0_1px_#ffffff)_drop-shadow(0_0_1px_#111111)]';

function openGames(): void {
  openScreen({ kind: 'games' });
}

function isBoardMoveAccepted(): boolean {
  return false;
}

function listBlunderArrows(blunder: BlunderView | undefined): Arrow[] {
  if (blunder === undefined) return [];
  return [
    { ...uciToArrow(blunder.playedUci), color: PLAYED_ARROW_COLOUR },
    { ...uciToArrow(blunder.betterUci), color: BETTER_ARROW_COLOUR },
  ];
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

interface GameStepperProps {
  step: GameStep | null;
  position: number;
  stepCount: number;
  onMove: (control: 'previous' | 'next') => void;
}

function GameStepper({ step, position, stepCount, onMove }: GameStepperProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className="flex items-center justify-between gap-3 mt-1 roomy:mt-0 [&_button]:size-11 [&_button]:min-h-11">
      <IconButton
        label={t('games.page.previous')}
        icon="chevron-left"
        variant="outlined"
        isDisabled={position === 0}
        onActivate={() => onMove('previous')}
      />
      <p className="flex flex-col items-center min-w-0" aria-live="polite">
        <span className="font-bold leading-5">
          {step === null
            ? t('games.page.start')
            : selectLocalizedText(step.notation, i18n.language)}
        </span>
        <span className="text-sm leading-5 text-ink-muted tabular-nums">
          {t('games.page.position', { position, total: stepCount })}
        </span>
      </p>
      <IconButton
        label={t('games.page.next')}
        icon="chevron-right"
        variant="outlined"
        isDisabled={position === stepCount}
        onActivate={() => onMove('next')}
      />
    </div>
  );
}

function ShownGame({ game }: { game: PlayedGame }) {
  const { t } = useTranslation();
  const { boardStyle, isMoveSoundOn } = useAppState();
  const boardWidth = useBoardWidth();
  const progress = useGameAnalysisProgress();
  const analysis = useGameAnalyses().find(({ id }) => id === game.id);
  const { events } = useReviewLog();
  const [position, setPosition] = useState(0);
  const [isAsked, setIsAsked] = useState(false);
  const steps = useMemo(() => listGameSteps(game.movesUci), [game.movesUci]);
  const blunders = useMemo(
    () => listBlunderViews(game, analysis, selectRecalledCardIds(events)),
    [game, analysis, events],
  );
  const state = selectGamePageState(
    game.id,
    analysis === undefined ? null : blunders,
    progress,
    isAsked,
  );
  const step = selectGameStep(steps, position);
  const shownBlunder = blunders.find(({ ply }) => ply === position);
  const { theme } = getBoardAppearance(boardStyle);
  const Action = ACTION_BY_STATE[state];
  const isRunning = state === 'running';

  function askForAnalysis(): void {
    setIsAsked(true);
    void analyseGame(game.id);
  }

  return (
    <div
      ref={showPageFromTheTop}
      className="flex flex-col gap-1 roomy:gap-2 w-full lg:grid lg:grid-cols-[auto_minmax(0,1fr)] lg:gap-x-8 lg:items-start"
    >
      <div className="lg:col-span-2">
        <GameHeader game={game} onBack={openGames} />
      </div>
      <div className={OUTLINED_ARROWS_CLASS}>
        <BoardView
          orientation={game.readerSide}
          fen={selectPositionFen(steps, position)}
          onMove={isBoardMoveAccepted}
          mover="none"
          arrows={listBlunderArrows(shownBlunder)}
          highlightSquares={buildHighlightStyles(listGameStepSquares(step), theme)}
          boardStyleId={boardStyle}
          boardWidth={boardWidth}
          mark={null}
          evaluationBar={null}
          isMoveSoundOn={isMoveSoundOn}
        />
      </div>
      <div className="flex flex-col gap-3 w-full">
        <GameStepper
          step={step}
          position={position}
          stepCount={steps.length}
          onMove={(control) => setPosition(moveLineStepPosition(position, control, steps.length))}
        />
        <GameFullName game={game} />
        {blunders.length === 0 ? null : (
          <DisplayTitle text={t('games.page.blunders')} size="section" />
        )}
        <p role="status" className="leading-snug">
          {t(PAGE_STATE_KEY_BY_STATE[state])}
        </p>
        {isRunning ? (
          <GameProgressBar
            label={t('games.analysis.progress-label')}
            share={selectGameShare(progress)}
          />
        ) : null}
        <div className="flex flex-col gap-2 empty:hidden">
          {blunders.map((blunder) => (
            <GameBlunderRow
              key={blunder.ply}
              blunder={blunder}
              isShown={blunder.ply === position}
              onShow={(ply) => {
                setPosition(ply);
                showPageFromTheTop();
              }}
            />
          ))}
        </div>
        <ExternalLink
          href={game.url}
          label={t('games.page.site-link', { site: t(SITE_KEY_BY_SITE[game.site]) })}
        />
        <ActionBar>
          <Action gameId={game.id} onAnalyse={askForAnalysis} />
        </ActionBar>
      </div>
    </div>
  );
}

// @FollowsBlueprint organism-table-dispatch
export function GamePage({ gameId }: AppScreenProps) {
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
  return <ShownGame key={game.id} game={game} />;
}
