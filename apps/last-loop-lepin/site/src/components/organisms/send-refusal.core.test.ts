import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import { ORGANISER_SIGN_OUT_FAILURE, selectPasswordResetError } from './admin-errors.core';
import {
  buildRefusal,
  joinNamedFailure,
  joinRefusals,
  nameFailure,
  selectRefusalsStillToRetry,
  selectSendReason,
  selectShownNames,
} from './send-refusal.core';

const LOST_ACCESS: readonly (readonly [string, Error, string])[] = [
  ['a lost session', new ApiError(401, { error: 'sign-in-required' }), 'admin.session-expired'],
  ['a lost right', new ApiError(403, { error: 'organiser-required' }), 'admin.organisers-only'],
  ['a lost network', new TypeError('Failed to fetch'), 'self-punch.no-connection'],
];

// @FollowsBlueprint test-pure-unit
describe('selectSendReason', () => {
  it.each([
    [400, 'race-not-started', 'admin.punch.loop-not-started'],
    [400, 'race-finished', 'self-punch.rejected.race-finished'],
    [409, 'already-punched-this-loop', 'admin.punch.already-punched'],
    [409, 'already-passed', 'admin.punch.already-punched'],
    [400, 'already-out', 'admin.punch.already-out'],
    [400, 'runner-not-in-race', 'admin.punch.runner-not-in-edition'],
    [400, 'unknown-station', 'admin.punch.station-gone'],
    [404, 'punch-not-found', 'admin.punch.punch-gone'],
    [404, 'passage-not-found', 'admin.punch.punch-gone'],
    [409, 'edition-not-found', 'registration.error.edition-not-found'],
    [409, 'price-unset', 'registration.error.price-unset'],
    [500, 'refused', 'registration.error.generic'],
  ])('reads the refusal %i %s', (status, code, key) => {
    expect(selectSendReason(new ApiError(status, { error: code }))).toBe(key);
  });

  it.each(LOST_ACCESS)('names %s', (_cause, error, key) => {
    expect(selectSendReason(error)).toBe(key);
  });
});

describe('buildRefusal', () => {
  it('carries the subject of the send beside its reason', () => {
    expect(buildRefusal(new ApiError(500, null), 'Alice', selectSendReason)).toEqual({
      key: 'registration.error.generic',
      about: ['Alice'],
      parameters: { summary: '', detail: '', contentType: '', status: '' },
    });
  });
});

describe('nameFailure', () => {
  it('names a failure that has no subject yet, and nothing when nothing failed', () => {
    const failure = selectPasswordResetError(new Error('offline'));
    expect(nameFailure(failure, 'Alice')).toEqual({ ...failure, about: ['Alice'] });
    expect(nameFailure(null, 'Alice')).toBeNull();
  });
});

const refuseSend = (about: string, error: Error = new TypeError('Failed to fetch')) =>
  buildRefusal(error, about, selectSendReason);

describe('joinRefusals', () => {
  const alreadyOut = new ApiError(400, { error: 'already-out' });

  it('names every refused subject once, under the reason they share', () => {
    const both = joinRefusals(refuseSend('Alice'), refuseSend('Bruno'));
    expect(both).toEqual({ ...refuseSend('Alice'), about: ['Alice', 'Bruno'] });
    expect(joinRefusals(both, refuseSend('Alice')).about).toEqual(['Alice', 'Bruno']);
  });

  it('says a generic reason for two subjects refused for two reasons', () => {
    expect(joinRefusals(refuseSend('Alice', alreadyOut), refuseSend('Bruno'))).toMatchObject({
      key: 'registration.error.generic',
      about: ['Alice', 'Bruno'],
    });
  });

  it('replaces a failure that has no subject, and is replaced by one', () => {
    const refusal = refuseSend('Alice');
    expect(joinRefusals(null, refusal)).toBe(refusal);
    expect(joinRefusals(ORGANISER_SIGN_OUT_FAILURE, refusal)).toBe(refusal);
    expect(joinRefusals(refusal, ORGANISER_SIGN_OUT_FAILURE)).toBe(ORGANISER_SIGN_OUT_FAILURE);
  });
});

describe('selectShownNames', () => {
  it('names every part that fits on one line, and counts the others', () => {
    expect(selectShownNames([])).toBe('');
    expect(selectShownNames(['Nom', 'Fin'])).toBe('Nom, Fin');
    const [half, tail] = ['a'.repeat(19), 'b'.repeat(19)];
    expect(selectShownNames([half, tail])).toBe(`${half}, ${tail}`);
    expect(selectShownNames([half, `${tail}b`, 'Fin'])).toBe(`${half} +2`);
  });

  it('never cuts the first name, however long', () => {
    const name = 'a'.repeat(80);
    expect(selectShownNames([name, 'Fin'])).toBe(`${name} +1`);
  });
});

describe('joinNamedFailure', () => {
  it('joins the failure on screen, and clears it when there is no failure any more', () => {
    const alice = refuseSend('Alice');
    expect(joinNamedFailure(refuseSend('Dan'), alice)?.about).toEqual(['Dan', 'Alice']);
    expect(joinNamedFailure(alice, null)).toBeNull();
  });
});

describe('selectRefusalsStillToRetry', () => {
  const lost = buildRefusal(new TypeError('Failed to fetch'), 'Alice', selectSendReason);
  const both = joinRefusals(lost, { ...lost, about: ['Bruno'] });

  it.each([
    ['a lost connection', new TypeError('Failed to fetch'), selectSendReason],
    ['a server error', new ApiError(500, null), selectSendReason],
    ['a follow', new ApiError(500, null), () => 'follow.failed' as const],
  ])('keeps %s on screen while another subject is sent', (_cause, error, selectReason) => {
    const refusal = buildRefusal(error, 'Alice', selectReason);
    expect(selectRefusalsStillToRetry(refusal, 'Bruno')).toEqual(refusal);
  });

  it('takes off the subject being sent again, and that one alone', () => {
    expect(selectRefusalsStillToRetry(both, 'Alice')).toEqual({ ...lost, about: ['Bruno'] });
    expect(selectRefusalsStillToRetry(lost, 'Alice')).toBeNull();
  });

  it('leaves out a refusal no new try would change, or that names nobody', () => {
    const final = buildRefusal(
      new ApiError(409, { error: 'already-punched-this-loop' }),
      'Alice',
      selectSendReason,
    );
    expect(selectRefusalsStillToRetry(final, 'Bruno')).toBeNull();
    expect(selectRefusalsStillToRetry(ORGANISER_SIGN_OUT_FAILURE, 'Bruno')).toBeNull();
    expect(selectRefusalsStillToRetry(null, 'Bruno')).toBeNull();
  });
});
