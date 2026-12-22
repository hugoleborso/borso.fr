import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { TrainingLinkTile } from '@/components/molecules/TrainingLinkTile';
import { TrainingSkillTile } from '@/components/molecules/TrainingSkillTile';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import { openScreen } from '@/navigation/navigation.store';
import { selectTileRating } from '@/ratings/progress-wording.core';
import { useSkillRatings } from '@/ratings/skill-ratings.hook';
import type { TrainingStanding } from '@/ratings/training-rating.core';
import { SKILLS } from '@/training/session-selection.core';
import type { Skill } from '@/training/training-card.types';

const NO_RATINGS: ReadonlyMap<Skill, TrainingStanding> = new Map();

interface SkillTilesProps {
  ratings: ReadonlyMap<Skill, TrainingStanding>;
}

function SkillTiles({ ratings }: SkillTilesProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-3 auto-rows-fr flex-1 max-h-132 gap-2 roomy:gap-3">
      {SKILLS.map((skill, order) => {
        const face = selectSkillFace(skill);
        return (
          <TrainingSkillTile
            key={skill}
            face={face}
            name={t(face.nameKey)}
            rating={selectTileRating(ratings.get(skill))}
            order={order}
            onOpen={() => openScreen({ kind: 'training-session', skill, gameId: null })}
          />
        );
      })}
    </div>
  );
}

function RatedSkillTiles() {
  return <SkillTiles ratings={useSkillRatings()} />;
}

const SCREEN_CLASS =
  'flex flex-col gap-3 w-full max-w-xl mx-auto pt-2 -mb-2 ' +
  'min-h-[calc(100svh-env(safe-area-inset-top)-4rem-var(--spacing-tab-bar)-env(safe-area-inset-bottom))]';

// @FollowsBlueprint organism-presentational
export function TrainScreen() {
  const { t } = useTranslation();
  return (
    <div className={SCREEN_CLASS}>
      <DisplayTitle text={t('train.title')} size="screen" />
      <Suspense fallback={<SkillTiles ratings={NO_RATINGS} />}>
        <RatedSkillTiles />
      </Suspense>
      <div className="grid grid-cols-2 gap-2 roomy:gap-3">
        <TrainingLinkTile
          icon="decks"
          label={t('train.decks')}
          onOpen={() => openScreen({ kind: 'decks' })}
        />
        <TrainingLinkTile
          icon="explore"
          label={t('train.explore')}
          onOpen={() => openScreen({ kind: 'explore' })}
        />
      </div>
    </div>
  );
}
