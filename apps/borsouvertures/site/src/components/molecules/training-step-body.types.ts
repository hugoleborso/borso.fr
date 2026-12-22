import type { TextRef, TrainingCard, TrainingStep } from '@/training/training-card.types';
import type { TrainingSnapshot } from '@/training/training-machine.types';

// @FollowsBlueprint domain-types-module
export interface TrainingStepBodyProps {
  card: TrainingCard;
  step: TrainingStep;
  snapshot: TrainingSnapshot;
  readText: (ref: TextRef) => string;
  onChooseAnswer: (choiceId: string) => void;
}
