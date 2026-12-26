import { formatLocalizedMove } from '@/training/openings/localized-notation.utils';
import { selectLocalizedText } from '@/training/training-view.core';

const FIRST_MOVE_NUMBER = '1. ';

// @FollowsBlueprint utils-formatter
export function formatNotation(notation: string, language: string): string {
  return selectLocalizedText(formatLocalizedMove(notation), language);
}

export function formatLineName(lineName: string, language: string): string {
  return lineName.startsWith(FIRST_MOVE_NUMBER) ? formatNotation(lineName, language) : lineName;
}
