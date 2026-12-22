import type { ComponentType } from 'react';
import { useTranslation } from 'react-i18next';
import { useCoachCharacterId } from '@/coach/coach-character.hook';
import { useCoachDay } from '@/coach/coach-day.hook';
import {
  buildSkillScreen,
  type GamesLink,
  selectGamesLink,
  selectStartScreen,
} from '@/coach/coach-start.core';
import { openCoachDay } from '@/coach/replayed-games.setup';
import { Button } from '@/components/atoms/Button';
import { CoachAvatar } from '@/components/atoms/CoachAvatar';
import { EmptySlot } from '@/components/atoms/EmptySlot';
import { CoachFigures } from '@/components/molecules/CoachFigures';
import { CoachScene } from '@/components/molecules/CoachScene';
import { MissionList } from '@/components/molecules/MissionList';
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

function SeeGames() {
  const { t } = useTranslation();
  return <Button label={t('coach.home.see-games')} variant="quiet" onActivate={openGames} />;
}

function AddGames() {
  const { t } = useTranslation();
  return <Button label={t('coach.home.add-games')} variant="quiet" onActivate={openGames} />;
}

const GAMES_LINK_BY_KIND: Record<GamesLink, ComponentType> = {
  see: SeeGames,
  add: AddGames,
  none: EmptySlot,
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
  const GamesLinkSlot = GAMES_LINK_BY_KIND[selectGamesLink(advice.action, hasGames)];
  const { goal, missions } = progress;
  return (
    <CoachScene
      coach={
        <CoachAvatar
          characterId={characterId}
          mood={advice.mood}
          goalPercent={selectGoalPercent(goal.points, goal.goal)}
        />
      }
      message={t(advice.textKey, advice.values)}
      action={<GamesLinkSlot />}
      points={goal.points}
    >
      <Banner />
      <CoachFigures progress={progress} />
      <MissionList title={t('coach.home.missions')}>
        {missions.map((mission, order) => (
          <MissionRow
            key={mission.skill}
            mission={mission}
            order={order}
            onOpen={(skill) => openScreen(buildSkillScreen(skill))}
          />
        ))}
      </MissionList>
      <div className="grid">
        <Button
          label={t('coach.home.start')}
          variant="primary"
          size="large"
          onActivate={() => openScreen(selectStartScreen(advice.action, missions))}
        />
      </div>
    </CoachScene>
  );
}
