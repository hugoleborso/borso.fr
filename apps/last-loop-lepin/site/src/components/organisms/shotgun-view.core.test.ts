import { describe, expect, it } from 'vitest';
import type { PublicRegistrationSettingsDto } from '../../lib/race.types';
import { OPENING_SHOTGUN_CHOICE, type RunnerProfileFormValues } from './shotgun-card.core';
import {
  describeShotgunCard,
  describeShotgunForm,
  type ShotgunFormFacts,
} from './shotgun-view.core';

const OPENS_AT = '2027-01-17T11:00:00.000Z';
const OPENS_AT_MS = new Date(OPENS_AT).getTime();

function buildSettings(
  overrides: Partial<PublicRegistrationSettingsDto> = {},
): PublicRegistrationSettingsDto {
  return {
    editionSlug: 'lepin-2027',
    shotgunOpensAt: OPENS_AT,
    soloSeats: 50,
    relaySeats: 6,
    soloSeatsLeft: 12,
    relaySeatsLeft: 1,
    relayTeamSize: 4,
    priceCents: 4_000,
    relayPriceCents: 10_000,
    requiresLicenceOrPps: false,
    stations: [],
    ...overrides,
  };
}

const FILLED: RunnerProfileFormValues = {
  birthDate: '1990-04-12',
  emergencyContactName: 'Dominique Roux',
  emergencyContactPhone: '+33 6 12 34 56 78',
  phone: '',
  licenceOrPpsNumber: '',
};

// @FollowsBlueprint test-pure-unit
describe('describeShotgunCard', () => {
  const FULL = buildSettings({ soloSeatsLeft: 0, relaySeatsLeft: 0 });

  it('counts down to the opening', () => {
    const view = describeShotgunCard(FULL, OPENS_AT_MS - 61_000);
    expect(view).toEqual({
      phase: 'before-opening',
      isFull: false,
      countdown: { days: 0, hours: 0, minutes: 1, seconds: 1 },
    });
  });

  it('is full only once open with no seat left', () => {
    expect(describeShotgunCard(FULL, OPENS_AT_MS)).toMatchObject({ phase: 'open', isFull: true });
    expect(describeShotgunCard(buildSettings(), OPENS_AT_MS).isFull).toBe(false);
  });

  it('counts nothing while no date is set', () => {
    const view = describeShotgunCard(buildSettings({ shotgunOpensAt: null }), -OPENS_AT_MS);
    expect(view).toEqual({
      phase: 'unscheduled',
      isFull: false,
      countdown: { days: 0, hours: 0, minutes: 0, seconds: 0 },
    });
  });
});

describe('describeShotgunForm', () => {
  const FACTS: ShotgunFormFacts = {
    values: FILLED,
    choice: { ...OPENING_SHOTGUN_CHOICE, kind: 'solo' },
    settings: buildSettings(),
    isOpen: true,
    isSignedIn: true,
    hasAcceptedWaiver: true,
    isSubmitting: false,
  };
  const soloFull = buildSettings({ soloSeatsLeft: 0 });

  it('lets a filled form leave once the shotgun is open', () => {
    expect(describeShotgunForm(FACTS)).toEqual({
      gaps: { missing: [], invalid: [] },
      canSubmit: true,
      kindChoices: ['solo', 'relay'],
      isChosenKindFullNoted: false,
      submitLabelKey: 'shotgun.submit',
      submitIconName: 'arrow-right',
    });
  });

  it.each([
    { reason: 'before the opening', facts: { isOpen: false } },
    { reason: 'without the waiver', facts: { hasAcceptedWaiver: false } },
    { reason: 'while it is leaving', facts: { isSubmitting: true } },
    { reason: 'with a gap', facts: { values: { ...FILLED, birthDate: '' } } },
  ])('holds the form $reason', ({ facts }) => {
    const view = describeShotgunForm({ ...FACTS, ...facts });
    expect(view).toMatchObject({ canSubmit: false, submitIconName: 'lock' });
  });

  it('asks no waiver of a visitor, who signs it once signed in', () => {
    const visitor = { ...FACTS, isSignedIn: false, hasAcceptedWaiver: false };
    expect(describeShotgunForm(visitor).canSubmit).toBe(true);
  });

  it('offers no choice of kind where the edition has one kind alone', () => {
    const settings = buildSettings({ relaySeats: 0, relaySeatsLeft: 0 });
    expect(describeShotgunForm({ ...FACTS, settings }).kindChoices).toEqual([]);
  });

  it('notes the chosen kind as full while another one has seats, once open', () => {
    expect(describeShotgunForm({ ...FACTS, settings: soloFull })).toMatchObject({
      isChosenKindFullNoted: true,
      submitLabelKey: 'shotgun.full.waitlist',
    });
    expect(describeShotgunForm({ ...FACTS, settings: soloFull, isOpen: false })).toMatchObject({
      isChosenKindFullNoted: false,
      submitLabelKey: 'shotgun.submit',
      submitIconName: 'lock',
    });
  });

  it('leaves the note to the card once every kind is full', () => {
    const settings = buildSettings({ soloSeatsLeft: 0, relaySeatsLeft: 0 });
    expect(describeShotgunForm({ ...FACTS, settings }).isChosenKindFullNoted).toBe(false);
  });

  it('keeps the arrow on a full kind that waits for the send', () => {
    const facts = { ...FACTS, settings: soloFull, isSubmitting: true };
    expect(describeShotgunForm(facts)).toMatchObject({
      submitLabelKey: 'shotgun.submitting',
      submitIconName: 'arrow-right',
    });
  });
});
