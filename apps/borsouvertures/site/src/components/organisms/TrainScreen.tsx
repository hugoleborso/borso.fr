import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { TrainingLinkRow } from '@/components/molecules/TrainingLinkRow';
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
    <div className="grid grid-cols-3 gap-2 roomy:gap-3">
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

// @FollowsBlueprint organism-presentational
export function TrainScreen() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 w-full max-w-xl mx-auto pt-2">
      <DisplayTitle text={t('train.title')} size="screen" />
      <Suspense fallback={<SkillTiles ratings={NO_RATINGS} />}>
        <RatedSkillTiles />
      </Suspense>
      <Card>
        <TrainingLinkRow
          icon="decks"
          label={t('train.decks')}
          onOpen={() => openScreen({ kind: 'decks' })}
        />
        <TrainingLinkRow
          icon="explore"
          label={t('train.explore')}
          onOpen={() => openScreen({ kind: 'explore' })}
        />
      </Card>
    </div>
  );
}
