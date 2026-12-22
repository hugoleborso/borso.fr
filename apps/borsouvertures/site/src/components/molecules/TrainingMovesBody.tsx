import { useTranslation } from 'react-i18next';
import { TrainingTurnLine } from '@/components/atoms/TrainingTurnLine';
import type { Side } from '@/state/persistedState.utils';
import { selectReaderSide } from '@/training/training-view.core';
import type { TrainingStepBodyProps } from './training-step-body.types';

const TURN_KEY_BY_SIDE = {
  white: 'training.turn.white',
  black: 'training.turn.black',
} as const satisfies Record<Side, string>;

// @FollowsBlueprint molecule-presentational
export function TrainingMovesBody({ card }: TrainingStepBodyProps) {
  const { t } = useTranslation();
  const side = selectReaderSide(card);
  return <TrainingTurnLine side={side} label={t(TURN_KEY_BY_SIDE[side])} />;
}
