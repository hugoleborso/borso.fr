import type { LocalizedText, TextRef, TrainingBoard, TrainingChoice } from '../training-card.types';
import { sortByStableOrder } from './stable-order.utils';
import type { WordExample, WrittenChoice } from './written-content.types';

export function buildContentText(text: LocalizedText): TextRef {
  return { kind: 'content', text };
}

// @FollowsBlueprint core-projection
export function buildOrderedChoices(
  choices: readonly WrittenChoice[],
  orderKey: string,
): TrainingChoice[] {
  return sortByStableOrder(choices, orderKey).map((choice) => ({
    id: choice.id,
    label: buildContentText(choice.text),
  }));
}

export function buildStillBoard({ fen, orientation }: WordExample): TrainingBoard {
  return { fen, orientation, introMoveUci: null, arePiecesHidden: false };
}
