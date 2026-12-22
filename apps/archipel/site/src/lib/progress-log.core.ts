import type { Action } from '@domain/action.types';
import type { ProgressCardPlay } from '@domain/cities/cities.types';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import type { Described, LogPart } from './log-entries.core';

export const NAMED_PROGRESS_PLAYS = [
  'choose-dice',
  'swap-number-tokens',
  'cheaper-improvement',
  'cheaper-city',
  'free-promotions',
  'forced-exchange',
  'take-from-leader',
  'place-merchant',
  'cheap-trades',
  'desert-defender',
  'remove-road',
  'displace-defender',
  'sabotage',
  'spy',
  'collect-gifts',
] as const satisfies readonly ProgressCardPlay['kind'][];

export type NamedProgressPlay = (typeof NAMED_PROGRESS_PLAYS)[number];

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

export type ProgressSentence = ProgressRecordAction['type'] | `progress.${NamedProgressPlay}`;

interface ProgressDescribed extends Omit<Described, 'sentence'> {
  readonly sentence: ProgressSentence;
}

const icon = (concept: IconConcept): LogPart => ({ kind: 'icon', concept });

function readNamedPlay(kind: ProgressCardPlay['kind']): NamedProgressPlay | null {
  return NAMED_PROGRESS_PLAYS.find((named) => named === kind) ?? null;
}

// @FollowsBlueprint core-view-projection
export function describeProgressRecord(action: ProgressRecordAction): ProgressDescribed {
  switch (action.type) {
    case 'play-progress-card': {
      const named = readNamedPlay(action.card.kind);
      return {
        sentence: named === null ? action.type : `progress.${named}`,
        parts: [icon(`progress-card.${action.card.kind}`)],
        filter: null,
      };
    }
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
