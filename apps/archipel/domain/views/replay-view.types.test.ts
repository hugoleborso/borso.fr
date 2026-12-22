import { describe, expect, it } from 'vitest';
import type { ActionRecord } from '../action.types';
import type { ReplayLog } from './replay-view.types';

type IsNever<Type> = [Type] extends [never] ? true : false;

// @FollowsBlueprint test-pure-unit
describe('the replay of a finished game', () => {
  it('holds the map seed and every stored record, all a fold needs to rebuild each revision', () => {
    const isSeeded: IsNever<Exclude<'mapSeed', keyof ReplayLog['settings']>> = true;
    const isWholeLog: IsNever<Exclude<ReplayLog['records'][number], ActionRecord>> = true;
    expect([isSeeded, isWholeLog]).toEqual([true, true]);
  });
});
