import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import { useCoachDay } from '@/coach/coach-day.hook';
import { buildSkillScreen, selectStartScreen } from '@/coach/coach-start.core';
import { openCoachDay } from '@/coach/replayed-games.setup';
import { ActionBar } from '@/components/atoms/ActionBar';
import { BuildStep } from '@/components/atoms/BuildStep';
import { Button } from '@/components/atoms/Button';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { CoachFigures } from '@/components/molecules/CoachFigures';
import { CoachHero } from '@/components/molecules/CoachHero';
import { MissionRow } from '@/components/molecules/MissionRow';
import { ProgressNotKeptBanner } from '@/components/molecules/ProgressNotKeptBanner';
import type { ComponentByFlag } from '@/lib/componentTable.types';
import { useSessionStart } from '@/lib/session-start.hook';
import { openScreen } from '@/navigation/navigation.store';
import { useReviewLog } from '@/review/review-log.store';
import { selectGoalPercent } from '@/training/training-view.core';

function openGames(): void {
  openScreen({ kind: 'games' });
}

function AddGames() {
  const { t } = useTranslation();
  return <Button label={t('coach.home.add-games')} onActivate={openGames} />;
}

const ADD_GAMES_BY_HAVING_GAMES: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: AddGames,
};

const BANNER_BY_PROGRESS_KEPT: ComponentByFlag<Record<string, never>> = {
  true: EmptySlot,
  false: ProgressNotKeptBanner,
};

// @FollowsBlueprint organism-table-dispatch
export function CoachScreen() {
  const { t } = useTranslation();
  const characterId = useCoachCharacterId();
  const { progress, advice, hasGames } = useCoachDay();
  const { isProgressKept } = useReviewLog();
  useSessionStart(() => {
    void openCoachDay();
  });
  const Banner = BANNER_BY_PROGRESS_KEPT[`${isProgressKept}`];
  const AddGamesSlot = ADD_GAMES_BY_HAVING_GAMES[`${hasGames}`];
  const { goal, missions } = progress;
  return (
    <div className="flex flex-col gap-4 w-full max-w-xl mx-auto">
      <Banner />
      <CoachHero
        characterId={characterId}
        advice={advice}
        goalPercent={selectGoalPercent(goal.points, goal.goal)}
        onOpenGames={openGames}
      />
      <CoachFigures progress={progress} />
      <section className="flex flex-col gap-2">
        <DisplayTitle text={t('coach.home.missions')} size="section" />
        <Card>
          <ul className="flex flex-col">
            {missions.map((mission, order) => (
              <li key={mission.skill} className="border-b border-rule last:border-b-0">
                <BuildStep order={order}>
                  <MissionRow
                    mission={mission}
                    onOpen={(skill) => openScreen(buildSkillScreen(skill))}
                  />
                </BuildStep>
              </li>
            ))}
          </ul>
        </Card>
      </section>
      <AddGamesSlot />
      <ActionBar>
        <Button
          label={t('coach.home.start')}
          variant="primary"
          onActivate={() => openScreen(selectStartScreen(advice.action, missions))}
        />
      </ActionBar>
    </div>
  );
}
