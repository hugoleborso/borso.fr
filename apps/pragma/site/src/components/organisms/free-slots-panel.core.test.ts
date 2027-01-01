import { describe, expect, it } from 'vitest';
import { describeFreeSlotsPanel } from './free-slots-panel.core';

function withoutCalendar(memberId: string) {
  return { memberId, reason: 'no-calendar', calendarName: null, calendarPosition: null } as const;
}

// @FollowsBlueprint test-pure-unit
describe('describeFreeSlotsPanel', () => {
  const HUGO = { id: 'hugo', firstName: 'Hugo' };
  const NINA = { id: 'nina', firstName: 'Nina' };
  const READ = { isLoaded: true, slotCount: 2, excludedMembers: [], members: [HUGO, NINA] };

  it('lists the slots with nobody missing', () => {
    expect(describeFreeSlotsPanel(READ)).toEqual({
      content: 'slots',
      exclusions: [],
      isCountShown: false,
    });
  });

  it('counts who is missing beside the slots', () => {
    expect(describeFreeSlotsPanel({ ...READ, excludedMembers: [withoutCalendar('nina')] })).toEqual(
      {
        content: 'slots',
        exclusions: [
          { firstName: 'Nina', reason: 'no-calendar', calendarName: null, calendarPosition: null },
        ],
        isCountShown: true,
      },
    );
  });

  it('counts nobody when no member has a calendar, since the panel says so already', () => {
    const excludedMembers = [withoutCalendar('hugo'), withoutCalendar('nina')];
    expect(describeFreeSlotsPanel({ ...READ, excludedMembers })).toMatchObject({
      content: 'no-calendar-at-all',
      isCountShown: false,
    });
  });

  it('names nobody until the members are read', () => {
    const excludedMembers = [withoutCalendar('nina')];
    expect(describeFreeSlotsPanel({ ...READ, excludedMembers, members: undefined })).toEqual({
      content: 'slots',
      exclusions: [],
      isCountShown: false,
    });
  });
});
