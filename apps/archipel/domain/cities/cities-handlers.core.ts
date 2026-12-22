import type { SeatIndex } from '../game-settings.types';
import type { GameState } from '../game-state.types';
import { type Play, refusePlay } from '../rules/play.core';
import { prepareChooseAqueductResource } from './cities-roll.core';
import type { CitiesAction } from './cities.types';
import { prepareBuildCityWall } from './city-wall.core';
import {
  prepareChaseBlocker,
  prepareDisplaceDefender,
  prepareMoveDefender,
  prepareRelocateDefender,
} from './defender-moves.core';
import {
  prepareActivateDefender,
  prepareBuildDefender,
  preparePromoteDefender,
} from './defender.core';
import { prepareImproveCity } from './improvement.core';
import { prepareChoosePillagedCity } from './pillage.core';
import {
  prepareChooseProgressReward,
  prepareDiscardProgressCard,
  prepareGiveCards,
  prepareGiveCommodity,
  preparePlaceDesertedDefender,
  prepareRemoveDefender,
  prepareTakeCards,
  prepareTakeProgressCard,
} from './progress-answers.core';
import { preparePlayProgressCard } from './progress-card.core';

function prepareSupportedAction(state: GameState, seat: SeatIndex, action: CitiesAction): Play {
  switch (action.type) {
    case 'improve-city':
      return prepareImproveCity(state, seat, action.track);
    case 'build-city-wall':
      return prepareBuildCityWall(state, seat, action.vertex);
    case 'build-defender':
      return prepareBuildDefender(state, seat, action.vertex);
    case 'activate-defender':
      return prepareActivateDefender(state, seat, action.vertex);
    case 'promote-defender':
      return preparePromoteDefender(state, seat, action.vertex);
    case 'move-defender':
      return prepareMoveDefender(state, seat, action.from, action.to);
    case 'displace-defender':
      return prepareDisplaceDefender(state, seat, action.from, action.to);
    case 'chase-blocker':
      return prepareChaseBlocker(state, seat, action.defender);
    case 'play-progress-card':
      return preparePlayProgressCard(state, seat, action.card);
    case 'choose-aqueduct-resource':
      return prepareChooseAqueductResource(state, seat, action.resource);
    case 'choose-pillaged-city':
      return prepareChoosePillagedCity(state, seat, action.vertex);
    case 'relocate-defender':
      return prepareRelocateDefender(state, seat, action.to);
    default:
      return prepareCardDecision(state, seat, action);
  }
}

type CardDecisionAction = Extract<
  CitiesAction,
  {
    readonly type:
      | 'discard-progress-card'
      | 'choose-progress-reward'
      | 'give-commodity'
      | 'give-cards'
      | 'take-cards'
      | 'take-progress-card'
      | 'remove-defender'
      | 'place-deserted-defender';
  }
>;

function prepareCardDecision(state: GameState, seat: SeatIndex, action: CardDecisionAction): Play {
  switch (action.type) {
    case 'discard-progress-card':
      return action.card === null
        ? refusePlay('invalid-choice')
        : prepareDiscardProgressCard(state, seat, action.card);
    case 'choose-progress-reward':
      return prepareChooseProgressReward(state, seat, action.track);
    case 'give-commodity':
      return action.commodity === null
        ? refusePlay('invalid-choice')
        : prepareGiveCommodity(state, seat, action.commodity);
    case 'give-cards':
      return prepareGiveCards(state, seat, action.cards);
    case 'take-cards':
      return prepareTakeCards(state, seat, action.cards);
    case 'take-progress-card':
      return action.card === null
        ? refusePlay('invalid-choice')
        : prepareTakeProgressCard(state, seat, action.card);
    case 'remove-defender':
      return prepareRemoveDefender(state, seat, action.vertex);
    case 'place-deserted-defender':
      return preparePlaceDesertedDefender(state, seat, action.vertex);
  }
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareCitiesAction(state: GameState, seat: SeatIndex, action: CitiesAction): Play {
  return state.cities === null
    ? refusePlay('wrong-phase')
    : prepareSupportedAction(state, seat, action);
}
