import { Suspense, use, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import { Button } from '@/components/atoms/Button';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { ErrorPanel } from '@/components/atoms/ErrorPanel';
import { OpeningsLoadingPanel } from '@/components/molecules/OpeningsLoadingPanel';
import { ProgressNotKeptBanner } from '@/components/molecules/ProgressNotKeptBanner';
import { TrainingEmpty } from '@/components/molecules/TrainingEmpty';
import { TrainingGoalReached } from '@/components/molecules/TrainingGoalReached';
import { TrainingSummary } from '@/components/molecules/TrainingSummary';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { readGameAnalysesRequest } from '@/games/game-analyses.store';
import { readPlayedGamesRequest } from '@/games/played-games.store';
import { useSessionStart } from '@/lib/session-start.hook';
import { selectTrainingExitScreen } from '@/navigation/app-screen.core';
import { openScreen } from '@/navigation/navigation.store';
import { listSkillsToRate } from '@/ratings/card-ratings.core';
import { readCardRatingsRequest } from '@/ratings/card-ratings.setup';
import { readReviewLog, readReviewLogRequest, useReviewLog } from '@/review/review-log.store';
import { readSchedulerRequest } from '@/review/scheduler-resource.setup';
import { useTrainerStatistics } from '@/review/trainer-statistics.hook';
import { useAppState } from '@/state/appState';
import type { Skill, TrainingSource } from '@/training/training-card.types';
import { selectTrainingSession } from '@/training/training-effects.setup';
import { trainingMachine } from '@/training/training-machine.setup';
import { readTrainingSourceLoad, type TrainingSourceLoad } from '@/training/training-sources.setup';
import { useTrainingText } from '@/training/training-text.hook';
import { CoachSessionCelebration } from './CoachSessionCelebration';
import type { AppScreenProps } from './screen.types';
import { TrainingAskedCard } from './TrainingAskedCard';

const BANNER_BY_PROGRESS_KEPT: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: ProgressNotKeptBanner,
};

interface LoadedSessionProps {
  decks: AppScreenProps['decks'];
  skill: Skill;
  gameId: string | null;
  source: TrainingSource;
}

function LoadedSession({ decks, skill, gameId, source }: LoadedSessionProps) {
  const scheduler = use(readSchedulerRequest());
  const { isProgressKept } = useReviewLog();
  const { boardStyle } = useAppState();
  const characterId = useCoachCharacterId();
  const { streakDays } = useTrainerStatistics(decks);
  const readText = useTrainingText();
  const Banner = BANNER_BY_PROGRESS_KEPT[`${isProgressKept}`];

  function startSession(): void {
    trainingMachine.start(
      selectTrainingSession({
        skill,
        gameId,
        source,
        scheduler,
        events: readReviewLog().events,
      }),
    );
  }

  function leaveSession(): void {
    openScreen(selectTrainingExitScreen(gameId));
  }

  useSessionStart(startSession);
  const snapshot = useSyncExternalStore(trainingMachine.subscribe, trainingMachine.getSnapshot);
  const { card, cardCount, phase } = snapshot;
  if (cardCount === 0) return <TrainingEmpty onLeave={leaveSession} />;
  if (phase === 'goal-reached') {
    return (
      <TrainingGoalReached
        coach={<CoachAvatar characterId={characterId} mood="proud" />}
        dailyGoal={snapshot.dailyGoal}
        streakDays={streakDays}
        onContinue={trainingMachine.advance}
      />
    );
  }
  if (card === null) {
    return (
      <div className="flex flex-1 flex-col gap-2 min-h-0 has-[[data-band]]:pt-3 with-offer:sideways:has-[[data-band]]:pt-0 w-full max-w-xl mx-auto lg:max-w-none">
        <Banner />
        <TrainingSummary
          coach={<CoachSessionCelebration mood="happy" />}
          snapshot={snapshot}
          boardStyle={boardStyle}
          readText={readText}
          onAgain={startSession}
          onDone={leaveSession}
        />
      </div>
    );
  }
  return (
    <TrainingAskedCard card={card} snapshot={snapshot} readText={readText} onLeave={leaveSession} />
  );
}

interface SessionGateProps {
  decks: AppScreenProps['decks'];
  skill: Skill;
  gameId: string | null;
  request: Promise<TrainingSourceLoad>;
  onRetry: () => void;
}

function SessionGate({ decks, skill, gameId, request, onRetry }: SessionGateProps) {
  const { t } = useTranslation();
  use(readReviewLogRequest());
  use(readPlayedGamesRequest());
  use(readGameAnalysesRequest());
  const load = use(request);
  if (load.status === 'failed') {
    return (
      <div className="flex flex-col gap-3 pt-6">
        <ErrorPanel
          title={t('training.load-failure.title')}
          message={t('training.load-failure.message')}
          reloadLabel={t('training.load-failure.retry')}
          onReload={onRetry}
        />
        <Button
          label={t('training.empty.back')}
          onActivate={() => openScreen(selectTrainingExitScreen(gameId))}
        />
      </div>
    );
  }
  use(readCardRatingsRequest(listSkillsToRate(readReviewLog().events, skill)));
  return <LoadedSession decks={decks} skill={skill} gameId={gameId} source={load.source} />;
}

// @FollowsBlueprint organism-machine-bound
export function TrainingSession({ decks, skill, gameId }: AppScreenProps) {
  const askedSkill = skill ?? 'tactics';
  const [request, setRequest] = useState(() => readTrainingSourceLoad(askedSkill));
  return (
    <Suspense fallback={<OpeningsLoadingPanel />}>
      <SessionGate
        decks={decks}
        skill={askedSkill}
        gameId={gameId}
        request={request}
        onRetry={() => setRequest(readTrainingSourceLoad(askedSkill))}
      />
    </Suspense>
  );
}
