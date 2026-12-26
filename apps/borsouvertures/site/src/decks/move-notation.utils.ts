import {
  formatLocalizedMove,
  formatLocalizedName,
} from '@/training/openings/localized-notation.utils';
import { selectLocalizedText } from '@/training/training-view.core';

// @FollowsBlueprint utils-formatter
export function formatNotation(notation: string, language: string): string {
  return selectLocalizedText(formatLocalizedMove(notation), language);
}

export function formatLineName(lineName: string, language: string): string {
  return selectLocalizedText(formatLocalizedName(lineName), language);
}
