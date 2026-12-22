import { useTranslation } from 'react-i18next';
import { Card } from '@/components/atoms/Card';
import { DisplayTitle } from '@/components/atoms/DisplayTitle';
import { TrainingLinkRow } from '@/components/molecules/TrainingLinkRow';
import { TrainingSkillTile } from '@/components/molecules/TrainingSkillTile';
import { selectSkillFace } from '@/components/molecules/training-skill-face.core';
import { openScreen } from '@/navigation/navigation.store';
import { SKILLS } from '@/training/session-selection.core';
import type { Skill } from '@/training/training-card.types';

const RATING_BY_SKILL: Partial<Record<Skill, number>> = {};

// @FollowsBlueprint organism-presentational
export function TrainScreen() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-3 w-full max-w-xl mx-auto">
      <DisplayTitle text={t('train.title')} size="screen" />
      <div className="grid grid-cols-3 gap-2 roomy:gap-3">
        {SKILLS.map((skill, order) => {
          const face = selectSkillFace(skill);
          return (
            <TrainingSkillTile
              key={skill}
              face={face}
              name={t(face.nameKey)}
              rating={RATING_BY_SKILL[skill]}
              order={order}
              onOpen={() => openScreen({ kind: 'training-session', skill, gameId: null })}
            />
          );
        })}
      </div>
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
