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
      return refusePlay('nothing-to-decide');
  }
}

// @FollowsBlueprint core-decision-table-for-a-lifecycle
export function prepareCitiesAction(state: GameState, seat: SeatIndex, action: CitiesAction): Play {
  return state.cities === null
    ? refusePlay('wrong-phase')
    : prepareSupportedAction(state, seat, action);
}
