import { describe, expect, it } from 'vitest';
import {
  type Action,
  type ActionType,
  REFUSALS,
  type Refusal,
  type ServerEvent,
  type ServerEventType,
} from './action.types';

type IsNever<Type> = [Type] extends [never] ? true : false;

const EVERY_ACTION_TYPE: Readonly<Record<ActionType, true>> = {
  'place-settlement': true,
  'place-road': true,
  'place-city': true,
  'buy-development-card': true,
  'play-development-card': true,
  roll: true,
  discard: true,
  'move-blocker': true,
  steal: true,
  'offer-trade': true,
  'answer-trade': true,
  'confirm-trade': true,
  'withdraw-trade': true,
  'trade-with-bank': true,
  'end-turn': true,
  'pass-build-window': true,
  'vote-done': true,
  'place-ship': true,
  'move-ship': true,
  'choose-gold': true,
  'improve-city': true,
  'build-city-wall': true,
  'build-defender': true,
  'activate-defender': true,
  'promote-defender': true,
  'move-defender': true,
  'displace-defender': true,
  'chase-blocker': true,
  'play-progress-card': true,
  'discard-progress-card': true,
  'choose-aqueduct-resource': true,
  'choose-pillaged-city': true,
  'relocate-defender': true,
  'choose-progress-reward': true,
  'give-commodity': true,
  'give-cards': true,
  'take-cards': true,
  'take-progress-card': true,
  'remove-defender': true,
  'place-deserted-defender': true,
};

// @FollowsBlueprint test-pure-unit
describe('the actions a seat may send', () => {
  it('form one closed list, so the reducer, the input schema and the screen each handle every case', () => {
    expect(Object.keys(EVERY_ACTION_TYPE)).toHaveLength(40);
  });

  it('never name the seat that acts, which the server reads from the seat token', () => {
    const isFreeOfSeat: IsNever<Extract<Action, { readonly seat: unknown }>> = true;
    expect(isFreeOfSeat).toBe(true);
  });

  it('share no type with the events only the server writes', () => {
    const isDisjointByType: IsNever<Extract<ActionType, ServerEventType>> = true;
    const isDisjointByShape: IsNever<Extract<ServerEvent, Action>> = true;
    expect([isDisjointByType, isDisjointByShape]).toEqual([true, true]);
  });

  it('carry no random draw, which the server makes and stores beside the action', () => {
    const isFreeOfDraws: IsNever<Extract<Action, { readonly outcome: unknown }>> = true;
    expect(isFreeOfDraws).toBe(true);
  });
});

describe('the reasons an action is refused', () => {
  it('name each reason once, so the status table the controller indexes has one row per reason', () => {
    expect(new Set(REFUSALS).size).toBe(REFUSALS.length);
  });

  it('keep every reason the plan named for the first rules', () => {
    const plannedReasons: readonly Refusal[] = [
      'wrong-phase',
      'not-your-turn',
      'insufficient-resources',
      'spot-taken',
      'distance-rule',
      'not-connected-to-network',
      'no-pieces-left',
      'card-not-playable',
      'trade-closed',
      'game-finished',
      'seat-not-yours',
    ];
    expect(REFUSALS).toEqual(expect.arrayContaining([...plannedReasons]));
  });
});
