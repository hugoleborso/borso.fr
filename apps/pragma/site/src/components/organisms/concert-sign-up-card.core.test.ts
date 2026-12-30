import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api.client';
import { describeSignUpCard, type SignUpCardFacts } from './concert-sign-up-card.core';

const VISITOR: SignUpCardFacts = {
  status: 'idle',
  error: null,
  hasOpened: false,
  hasLeft: false,
  storedRegistration: null,
  isStoredStanding: undefined,
  hasSignedUpHere: false,
  isSignUpRequested: false,
  isFollowUpOpen: false,
};

function refusedFor(error: string) {
  return describeSignUpCard({
    ...VISITOR,
    status: 'error',
    error: new ApiError(409, 'refused', { error }),
  });
}

// @FollowsBlueprint test-pure-unit
describe('describeSignUpCard', () => {
  it('offers the sign-up to someone this phone does not know', () => {
    expect(describeSignUpCard(VISITOR)).toEqual({
      isRegistered: false,
      isSheetShown: false,
      isFollowUpShown: false,
      overlay: null,
      emailErrorKey: null,
      formErrorKey: null,
    });
  });

  it('remembers a registration until the server says it no longer stands', () => {
    const remembered = { ...VISITOR, storedRegistration: { id: 'r' } };
    expect(describeSignUpCard(remembered).isRegistered).toBe(true);
    expect(describeSignUpCard({ ...remembered, isStoredStanding: true }).isRegistered).toBe(true);
    expect(describeSignUpCard({ ...remembered, isStoredStanding: false }).isRegistered).toBe(false);
  });

  it('counts a sign-up just made here, whatever became of the earlier one', () => {
    const signedUp = { storedRegistration: { id: 'r' }, isStoredStanding: false };
    expect(
      describeSignUpCard({ ...VISITOR, ...signedUp, hasSignedUpHere: true }).isRegistered,
    ).toBe(true);
  });

  it('opens the sheet when it is asked for', () => {
    expect(describeSignUpCard({ ...VISITOR, isSignUpRequested: true }).isSheetShown).toBe(true);
  });

  it('puts each refusal beside what it refuses', () => {
    expect(refusedFor('already-registered')).toMatchObject({
      isSheetShown: true,
      emailErrorKey: 'concerts.alreadyRegistered',
      formErrorKey: null,
    });
    expect(refusedFor('rate-limited')).toMatchObject({
      emailErrorKey: null,
      formErrorKey: 'concerts.rateLimited',
    });
  });

  it('asks the follow-up questions once the sending screen has left', () => {
    const answered = { ...VISITOR, status: 'success', hasOpened: true } as const;
    const asked = { ...answered, isFollowUpOpen: true };
    expect(describeSignUpCard(asked)).toMatchObject({ isFollowUpShown: false, overlay: 'leaving' });
    expect(describeSignUpCard({ ...asked, hasLeft: true }).isFollowUpShown).toBe(true);
    expect(describeSignUpCard({ ...answered, hasLeft: true }).isFollowUpShown).toBe(false);
  });
});
