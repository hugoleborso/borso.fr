import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import { showCardByFigure } from '@site/components/atoms/figure-icons.core';
import type { ShownConcept } from '@site/components/atoms/game-icons.core';
import type { Described, LogPart } from './log-entries.core';

export type ProgressRecordAction = Extract<
  Action,
  {
    readonly type:
      | 'play-progress-card'
      | 'give-commodity'
      | 'give-cards'
      | 'take-cards'
      | 'take-progress-card'
      | 'discard-progress-card'
      | 'choose-progress-reward'
      | 'remove-defender'
      | 'place-deserted-defender';
  }
>;

export type ProgressSentence =
  | Exclude<ProgressRecordAction['type'], 'play-progress-card'>
  | `progress.${ProgressCardPlay['kind']}`;

interface ProgressDescribed extends Omit<Described, 'sentence'> {
  readonly sentence: ProgressSentence;
}

const icon = (concept: ShownConcept): LogPart => ({
  kind: 'icon',
  concept: showCardByFigure(concept),
});

// @FollowsBlueprint core-view-projection
export function describeProgressRecord(action: ProgressRecordAction): ProgressDescribed {
  switch (action.type) {
    case 'play-progress-card':
      return {
        sentence: `progress.${action.card.kind}`,
        parts: [icon(`progress-card.${action.card.kind}`)],
        filter: null,
      };
    case 'give-commodity':
      return {
        sentence: action.type,
        parts: [
          icon(`action.${action.type}`),
          ...(action.commodity === null ? [] : [icon(`commodity.${action.commodity}`)]),
        ],
        filter: null,
      };
    case 'give-cards':
    case 'take-cards':
      return {
        sentence: action.type,
        parts: [icon(`action.${action.type}`), { kind: 'cards', cards: action.cards }],
        filter: null,
      };
    case 'take-progress-card':
    case 'discard-progress-card':
      return {
        sentence: action.type,
        parts: [
          icon(`action.${action.type}`),
          ...(action.card === null ? [] : [icon(`progress-card.${action.card}`)]),
        ],
        filter: null,
      };
    case 'choose-progress-reward':
      return {
        sentence: action.type,
        parts: [icon(`action.${action.type}`), icon(`track.${action.track}`)],
        filter: null,
      };
    case 'remove-defender':
    case 'place-deserted-defender':
      return { sentence: action.type, parts: [icon(`action.${action.type}`)], filter: null };
  }
}
