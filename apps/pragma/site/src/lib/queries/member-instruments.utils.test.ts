import { describe, expect, it } from 'vitest';
import { planAssignment } from './member-instruments.utils';

// @FollowsBlueprint test-pure-unit
describe('planAssignment', () => {
  it('drops and adds only what changes for the member', () => {
    const played = [
      { memberId: 'anna', instrumentId: 'bass' },
      { memberId: 'anna', instrumentId: 'voice' },
      { memberId: 'ben', instrumentId: 'drums' },
    ];
    const assignment = { memberId: 'anna', instrumentIds: ['voice', 'drums'] };
    expect(planAssignment(played, assignment)).toEqual({
      before: ['bass', 'voice'],
      dropped: ['bass'],
      added: ['drums'],
    });
  });
});
