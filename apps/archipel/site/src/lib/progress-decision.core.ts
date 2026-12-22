import type { Action } from '@domain/action.types';
import type { Commodity, HandCardCounts } from '@domain/board/board.types';
import type { ImprovementTrack, ProgressCardKind } from '@domain/cities/cities.types';
import type { PendingDecision } from '@domain/game-state.types';
import type { SeatView } from '@domain/views/seat-view.types';
import type { CardColour } from '@site/components/atoms/card-face.variants';
import type { IconConcept } from '@site/components/atoms/game-icons.core';
import { selectOwnSeat } from './game-screen.core';

export type ChoiceDecisionKind =
  | 'give-commodity'
  | 'choose-progress-reward'
  | 'take-progress-card'
  | 'discard-progress-card';

export type ChoiceLabelKey =
  | `commodity.${Commodity}`
  | `track.${ImprovementTrack}`
  | `progress.${ProgressCardKind}`;

export type ChoiceHelpKey = `progress.help.${ProgressCardKind}`;

export interface ChoiceOption {
  readonly key: string;
  readonly labelKey: ChoiceLabelKey;
  readonly helpKey: ChoiceHelpKey | null;
  readonly concept: IconConcept;
  readonly colour: CardColour;
  readonly action: Action;
}

export interface ChoiceDecision {
  readonly kind: ChoiceDecisionKind;
  readonly options: readonly ChoiceOption[];
}

export type CardsDecisionKind = 'give-cards' | 'take-cards';

export interface CardsDecision {
  readonly kind: CardsDecisionKind;
  readonly hand: HandCardCounts;
  readonly required: number;
}

interface KindedOption {
  readonly kind: ChoiceDecisionKind;
  readonly option: ChoiceOption;
}

function readChoiceOption(action: Action): KindedOption | null {
  switch (action.type) {
    case 'give-commodity':
      return action.commodity === null
        ? null
        : {
            kind: action.type,
            option: {
              key: action.commodity,
              labelKey: `commodity.${action.commodity}`,
              helpKey: null,
              concept: `commodity.${action.commodity}`,
              colour: action.commodity,
              action,
            },
          };
    case 'choose-progress-reward':
      return {
        kind: action.type,
        option: {
          key: action.track,
          labelKey: `track.${action.track}`,
          helpKey: null,
          concept: `track.${action.track}`,
          colour: 'progress',
          action,
        },
      };
    case 'take-progress-card':
    case 'discard-progress-card':
      return action.card === null
        ? null
        : {
            kind: action.type,
            option: {
              key: action.card,
              labelKey: `progress.${action.card}`,
              helpKey: `progress.help.${action.card}`,
              concept: `progress-card.${action.card}`,
              colour: 'progress',
              action,
            },
          };
    default:
      return null;
  }
}

// @FollowsBlueprint core-view-projection
export function selectChoiceDecision(view: SeatView): ChoiceDecision | null {
  const options = view.legalActions.flatMap((action) => {
    const option = readChoiceOption(action);
    return option === null ? [] : [option];
  });
  const [first] = options;
  if (first === undefined) return null;
  return {
    kind: first.kind,
    options: options.filter(({ kind }) => kind === first.kind).map(({ option }) => option),
  };
}

function readCardsDecision(view: SeatView, decision: PendingDecision): CardsDecision | null {
  switch (decision.kind) {
    case 'give-cards':
      return { kind: 'give-cards', hand: view.ownHand?.hand ?? {}, required: decision.count };
    case 'take-cards': {
      const peek = view.ownHand?.peek;
      return {
        kind: 'take-cards',
        hand: peek?.kind === 'hand' ? peek.cards : {},
        required: decision.count,
      };
    }
    default:
      return null;
  }
}

export function selectCardsDecision(view: SeatView): CardsDecision | null {
  const own = selectOwnSeat(view);
  const answers = view.pending
    .filter((decision) => decision.seat === own)
    .map((decision) => readCardsDecision(view, decision));
  return answers.find((answer) => answer !== null) ?? null;
}

export function composeCardsAnswer(kind: CardsDecisionKind, cards: HandCardCounts): Action {
  return { type: kind, cards };
}
