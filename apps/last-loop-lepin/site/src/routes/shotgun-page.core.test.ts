import { describe, expect, it } from 'vitest';
import { ApiError } from '../lib/api-error';
import type { RegistrationDto, RunnerProfileDto } from '../lib/race.types';
import type { UnclaimedRequestDto } from '../lib/unclaimed-request.utils';
import { describeShotgunPage, type ShotgunPageFacts } from './shotgun-page.core';

const NOW_MS = new Date('2027-01-17T11:05:00.000Z').getTime();

const CLICK: UnclaimedRequestDto = {
  requestId: '6f1c2b8e-3d4a-4f5b-9c6d-7e8f9a0b1c2d',
  editionSlug: 'lepin-2027',
  kind: 'solo',
  status: 'holding',
  rank: 4,
  waitlistPosition: null,
  claimDeadline: '2027-01-17T11:10:00.000Z',
  claimToken: 'token-of-this-browser',
};
const LAPSED_CLICK = { ...CLICK, claimDeadline: '2027-01-17T11:00:00.000Z' };

const REGISTRATION: RegistrationDto = {
  requestId: '0c8f6a8e-9d1e-4b37-9c55-0a6c2f0d5e11',
  editionSlug: 'lepin-2027',
  kind: 'solo',
  role: 'solo',
  status: 'holding',
  rank: 3,
  waitlistPosition: null,
  deadline: '2027-01-20T11:00:00.000Z',
  requestedAt: '2027-01-17T11:00:00.120Z',
  paymentStatus: 'unpaid',
  paymentMethod: 'transfer',
  paymentReference: '3L-7K2Q',
  transferDeclaredAt: null,
  paidAt: null,
  paymentInstructions: null,
  amountDueCents: 4_000,
  bibLabel: null,
  runnerSlug: null,
  whatsappUrl: null,
  team: null,
  waiver: { currentVersion: '2027-01', acceptedVersion: null, acceptedAt: null },
};

const PROFILE: RunnerProfileDto = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: null,
  licenceOrPpsNumber: null,
};

const UNREAD = { data: undefined };
const SIGNED_IN = { data: { account: {} } };
const NO_PLACE = { data: { registration: null } };
const NO_PROFILE = { data: { profile: null } };

const VISITOR: ShotgunPageFacts = {
  nowMs: NOW_MS,
  edition: { data: { edition: {} } },
  account: { data: { account: null } },
  registration: UNREAD,
  profile: UNREAD,
  settings: { data: { registration: { requiresLicenceOrPps: false } } },
  unclaimedRequests: [],
  hasAskedToSignIn: false,
  hasOpenedProfile: false,
  latestAction: 'claim',
  claimError: null,
};
const HOLDER: ShotgunPageFacts = {
  ...VISITOR,
  account: SIGNED_IN,
  registration: { data: { registration: REGISTRATION } },
  profile: { data: { profile: PROFILE } },
};

// @FollowsBlueprint test-pure-unit
describe('describeShotgunPage', () => {
  it('shows a visitor the form, and a button to sign in', () => {
    expect(describeShotgunPage(VISITOR)).toEqual({
      signInOffer: 'button',
      isMissingEditionNoted: false,
      isTitleShown: false,
      isFormShown: true,
      claimableRequests: [],
      claimFooter: 'none',
      claimErrorKey: null,
      isProfileOpening: false,
      isProfileShown: false,
    });
  });

  it('names the page itself until the card that carries its title is there', () => {
    expect(describeShotgunPage({ ...VISITOR, settings: UNREAD }).isTitleShown).toBe(true);
    expect(describeShotgunPage(HOLDER)).toMatchObject({ isFormShown: false, isTitleShown: true });
  });

  it('notes that no edition is planned only once the edition is read', () => {
    const none = { ...VISITOR, edition: { data: { edition: null } } };
    expect(describeShotgunPage(none).isMissingEditionNoted).toBe(true);
    expect(describeShotgunPage({ ...none, edition: UNREAD }).isMissingEditionNoted).toBe(false);
  });

  it('leaves the sign-in to the click that waits for its owner, until it is asked for', () => {
    const clicked = { ...VISITOR, unclaimedRequests: [CLICK, LAPSED_CLICK] };
    expect(describeShotgunPage(clicked)).toMatchObject({
      signInOffer: 'none',
      isFormShown: false,
      claimableRequests: [CLICK],
      claimFooter: 'sign-in',
    });
    const asked = describeShotgunPage({ ...clicked, hasAskedToSignIn: true });
    expect(asked.signInOffer).toBe('form');
    expect(describeShotgunPage({ ...clicked, account: SIGNED_IN }).claimFooter).toBe('claim');
  });

  it('forgets a click whose time has run out', () => {
    const lapsed = describeShotgunPage({ ...VISITOR, unclaimedRequests: [LAPSED_CLICK] });
    expect(lapsed).toMatchObject({ signInOffer: 'button', claimableRequests: [] });
  });

  it.each([
    { read: 'the account', facts: { account: UNREAD } },
    { read: 'the registration', facts: { account: SIGNED_IN, profile: NO_PROFILE } },
    { read: 'the profile', facts: { account: SIGNED_IN, registration: NO_PLACE } },
  ])('keeps the form back until $read is read', ({ facts }) => {
    expect(describeShotgunPage({ ...VISITOR, ...facts }).isFormShown).toBe(false);
  });

  it('shows the form to a signed-in person without a place', () => {
    expect(describeShotgunPage({ ...HOLDER, registration: NO_PLACE }).isFormShown).toBe(true);
  });

  it('opens the profile of a holder that lacks something, and keeps it open once completed', () => {
    const lacking = {
      ...HOLDER,
      settings: { data: { registration: { requiresLicenceOrPps: true } } },
    };
    expect(describeShotgunPage(lacking)).toMatchObject({
      isProfileOpening: true,
      isProfileShown: true,
    });
    expect(describeShotgunPage({ ...lacking, hasOpenedProfile: true })).toMatchObject({
      isProfileOpening: false,
      isProfileShown: true,
    });
    expect(describeShotgunPage({ ...HOLDER, hasOpenedProfile: true })).toMatchObject({
      isProfileOpening: false,
      isProfileShown: true,
    });
  });

  it.each([
    { holder: 'whose profile is complete', facts: {} },
    { holder: 'whose edition settings are unread', facts: { settings: UNREAD } },
    { holder: 'without a place', facts: { registration: NO_PLACE, profile: NO_PROFILE } },
    { holder: 'whose profile is unread', facts: { profile: UNREAD } },
    {
      holder: 'whose place has expired',
      facts: {
        registration: { data: { registration: { ...REGISTRATION, status: 'expired' as const } } },
        profile: NO_PROFILE,
      },
    },
  ])('leaves the profile closed for a person $holder', ({ facts }) => {
    expect(describeShotgunPage({ ...HOLDER, ...facts })).toMatchObject({
      isProfileOpening: false,
      isProfileShown: false,
    });
  });

  it('shows the refusal of a claim only while the claim is the last thing done', () => {
    const refused = { ...VISITOR, claimError: new ApiError(502, null) };
    expect(describeShotgunPage(refused).claimErrorKey).toBe('registration.error.generic');
    expect(describeShotgunPage({ ...refused, latestAction: 'seat' }).claimErrorKey).toBeNull();
  });
});
