import { describe, expect, it } from 'vitest';
import { describeConcertChange, startConcertForm } from './concert-details.core';

const ADA = 'aaaaaaaa-1111-4111-8111-111111111111';
const CONCERT = { venue: 'La Java', capacity: 80, friendsCountPerMember: { [ADA]: 2 } };
const OPENED = { venue: 'La Java', capacity: '80', friends: { [ADA]: 2 } };

// @FollowsBlueprint test-pure-unit
describe('startConcertForm', () => {
  it('opens on the values of the concert, and on empty fields where it holds none', () => {
    expect(startConcertForm(CONCERT)).toEqual(OPENED);
    expect(startConcertForm({ venue: null, capacity: null })).toEqual({
      venue: '',
      capacity: '',
      friends: {},
    });
  });
});

describe('describeConcertChange', () => {
  it('sends nothing of a form its author left as it opened', () => {
    expect(describeConcertChange(OPENED, CONCERT)).toEqual({});
  });

  it('sends each field typed over, trimmed, and leaves out the others', () => {
    expect(describeConcertChange({ ...OPENED, venue: ' La Boule ' }, CONCERT)).toEqual({
      venue: 'La Boule',
    });
    expect(describeConcertChange({ ...OPENED, capacity: ' 90 ' }, CONCERT)).toEqual({
      capacity: 90,
    });
    expect(describeConcertChange({ ...OPENED, friends: { [ADA]: 3 } }, CONCERT)).toEqual({
      friendsCountPerMember: { [ADA]: 3 },
    });
  });

  it('leaves the venue and the capacity as they are when their fields are emptied', () => {
    expect(describeConcertChange({ ...OPENED, venue: ' ', capacity: ' ' }, CONCERT)).toEqual({});
  });
});
