import type { IconName } from '@/components/atoms/Icon';
import type { Skill } from '@/training/training-card.types';

export interface SkillFace {
  icon: IconName;
  nameKey: `train.skill.${Skill}`;
  fieldClass: string;
}

const FACE_BY_SKILL: Record<Skill, SkillFace> = {
  tactics: {
    icon: 'tactics',
    nameKey: 'train.skill.tactics',
    fieldClass: 'block bg-skill-tactics text-on-skill-tactics',
  },
  endgames: {
    icon: 'endgames',
    nameKey: 'train.skill.endgames',
    fieldClass: 'block bg-skill-endgames text-on-skill-endgames',
  },
  openings: {
    icon: 'openings',
    nameKey: 'train.skill.openings',
    fieldClass: 'block bg-skill-openings text-on-skill-openings',
  },
  patterns: {
    icon: 'patterns',
    nameKey: 'train.skill.patterns',
    fieldClass: 'block bg-skill-patterns text-on-skill-patterns',
  },
  strategy: {
    icon: 'strategy',
    nameKey: 'train.skill.strategy',
    fieldClass: 'block bg-skill-strategy text-on-skill-strategy',
  },
  words: {
    icon: 'words',
    nameKey: 'train.skill.words',
    fieldClass: 'block bg-skill-words text-on-skill-words',
  },
  vision: {
    icon: 'vision',
    nameKey: 'train.skill.vision',
    fieldClass: 'block bg-skill-vision text-on-skill-vision',
  },
  reflex: {
    icon: 'reflex',
    nameKey: 'train.skill.reflex',
    fieldClass: 'block bg-skill-reflex text-on-skill-reflex',
  },
  blunders: {
    icon: 'blunders',
    nameKey: 'train.skill.blunders',
    fieldClass: 'block bg-skill-blunders text-on-skill-blunders',
  },
};

// @FollowsBlueprint core-appearance
export function selectSkillFace(skill: Skill): SkillFace {
  return FACE_BY_SKILL[skill];
}
