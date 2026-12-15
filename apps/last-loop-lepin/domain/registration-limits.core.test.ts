import { describe, expect, it } from 'vitest';
import {
  buildClaimDeadline,
  buildPaymentDeadline,
  buildPaymentReminderMoment,
  CAPTAIN_SLOT_INDEX,
  CLAIM_WINDOW_MINUTES,
  MAXIMUM_RELAY_TEAM_SIZE,
  MINIMUM_RELAY_TEAM_SIZE,
  PAYMENT_DEADLINE_HOURS,
  PAYMENT_REMINDER_HOURS_BEFORE_DEADLINE,
  REGISTRATION_KINDS,
  RELAY_BIB_OFFSET,
  selectFirstBib,
  selectLastBib,
} from './registration-limits.core';

// @FollowsBlueprint test-pure-unit
describe('registration limits', () => {
  it('gives a seat holder 72 hours to pay and reminds them 24 hours before the end', () => {
    expect(PAYMENT_DEADLINE_HOURS).toBe(72);
    expect(PAYMENT_REMINDER_HOURS_BEFORE_DEADLINE).toBe(24);
  });

  it('builds the deadline 72 hours after the seat was won', () => {
    expect(buildPaymentDeadline(new Date('2027-01-17T12:00:00Z'))).toEqual(
      new Date('2027-01-20T12:00:00Z'),
    );
  });

  it('lets a click be claimed for 10 minutes after it was recorded', () => {
    expect(CLAIM_WINDOW_MINUTES).toBe(10);
    expect(buildClaimDeadline(new Date('2027-01-17T12:00:00.250Z'))).toEqual(
      new Date('2027-01-17T12:10:00.250Z'),
    );
  });

  it('builds the reminder moment 24 hours before the deadline', () => {
    expect(buildPaymentReminderMoment(new Date('2027-01-20T12:00:00Z'))).toEqual(
      new Date('2027-01-19T12:00:00Z'),
    );
  });

  it('numbers solo bibs from 1 and relay bibs after the relay offset, in two ranges that never meet', () => {
    expect(selectFirstBib('solo')).toBe(1);
    expect(selectLastBib('solo')).toBe(RELAY_BIB_OFFSET - 1);
    expect(selectFirstBib('relay')).toBe(RELAY_BIB_OFFSET + 1);
    expect(selectLastBib('relay')).toBe(RELAY_BIB_OFFSET * 2 - 1);
  });

  it('names the two kinds, a captain slot and the team size bounds', () => {
    expect(REGISTRATION_KINDS).toEqual(['solo', 'relay']);
    expect(CAPTAIN_SLOT_INDEX).toBe(1);
    expect(MINIMUM_RELAY_TEAM_SIZE).toBeLessThan(MAXIMUM_RELAY_TEAM_SIZE);
  });
});
