import { describe, expect, it } from 'vitest';
import { ApiError } from '../../lib/api-error';
import english from '../../i18n/en.json';
import {
  type AdminErrorKey,
  type AdminErrorMessage,
  ORGANISER_SIGN_OUT_FAILURE,
  type Refusal,
  type SendSubject,
} from './admin-errors.core';
import {
  buildRefusal,
  dropRefusal,
  joinRefusal,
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

const LOST = new TypeError('Failed to fetch');
const ALREADY_PUNCHED = new ApiError(409, { error: 'already-punched-this-loop' });
const subjectOf = (name: string, fact: SendSubject['fact'] = `punch:${name}`) => ({ fact, name });
const refuse = (name: string, error: Error = LOST, fact?: SendSubject['fact']) =>
  buildRefusal(error, subjectOf(name, fact), selectSendReason);
const show = (...refusals: readonly Refusal[]) =>
  refusals.reduce<AdminErrorMessage | null>((shown, refusal) => joinRefusal(shown, refusal), null);

describe('buildRefusal', () => {
  it('carries the subject of the send beside its reason', () => {
    expect(refuse('Alice', new ApiError(500, null))).toEqual({
      fact: 'punch:Alice',
      name: 'Alice',
      reason: 'registration.error.generic',
    });
  });
});

describe('joinRefusal', () => {
  it('names every refused subject once, under the reason they share', () => {
    const [alice, bruno] = [refuse('Alice'), refuse('Bruno')];
    expect(show(alice, bruno, alice)).toEqual({
      key: 'self-punch.no-connection',
      about: ['Bruno', 'Alice'],
      refusals: [bruno, alice],
      parameters: { summary: '', detail: '', contentType: '', status: '' },
    });
  });

  it('says a generic reason for two subjects refused for two reasons', () => {
    expect(show(refuse('Alice', ALREADY_PUNCHED), refuse('Bruno'))).toMatchObject({
      key: 'registration.error.generic',
      about: ['Alice', 'Bruno'],
    });
  });

  it('writes one name once when two of its facts are refused', () => {
    const shown = show(refuse('Bob', LOST, 'registration:1'), refuse('Bob', LOST, 'password:bob'));
    expect(shown?.about).toEqual(['Bob']);
    expect(shown?.refusals).toHaveLength(2);
  });

  it('replaces a failure that has no subject', () => {
    expect(joinRefusal(ORGANISER_SIGN_OUT_FAILURE, refuse('Alice'))).toEqual(show(refuse('Alice')));
  });
});

describe('dropRefusal', () => {
  it('takes off one fact, and leaves a final refusal and a failure without a subject', () => {
    const final = refuse('Alice', ALREADY_PUNCHED);
    expect(dropRefusal(show(final, refuse('Bruno')), 'punch:Bruno')).toEqual(show(final));
    expect(dropRefusal(show(final), 'punch:Alice')).toBeNull();
    expect(dropRefusal(null, 'punch:Alice')).toBeNull();
    expect(dropRefusal(ORGANISER_SIGN_OUT_FAILURE, 'punch:Alice')).toBe(ORGANISER_SIGN_OUT_FAILURE);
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

const REASONS_THAT_ASK_TO_TRY_AGAIN: readonly AdminErrorKey[] = [
  'self-punch.interrupted',
  'self-punch.no-connection',
  'admin.password-reset.failed',
  'registration.error.generic',
  'follow.failed',
];
const REASONS_OF_A_SEND = /^(?:self-punch|admin\.password-reset|registration|follow)\./u;

function listSentences(texts: object, prefix = ''): readonly string[] {
  return Object.entries(texts).flatMap(([name, text]: [string, unknown]) =>
    typeof text === 'object' && text !== null
      ? listSentences(text, `${prefix}${name}.`)
      : [`${prefix}${name}: ${String(text)}`],
  );
}

describe('selectRefusalsStillToRetry', () => {
  it('knows every sentence of a send that asks to try again', () => {
    const asking = listSentences(english)
      .filter((sentence) => REASONS_OF_A_SEND.test(sentence))
      .filter((sentence) => sentence.endsWith('Try again.'))
      .map((sentence) => sentence.split(':')[0]);
    expect(asking).toHaveLength(REASONS_THAT_ASK_TO_TRY_AGAIN.length);
    expect(asking).toEqual(expect.arrayContaining([...REASONS_THAT_ASK_TO_TRY_AGAIN]));
  });

  it.each(REASONS_THAT_ASK_TO_TRY_AGAIN)('keeps %s while another fact is sent', (reason) => {
    const shown = show({ ...subjectOf('Alice'), reason });
    expect(selectRefusalsStillToRetry(shown, 'punch:Bruno')).toEqual(shown);
  });

  it('takes off the fact being sent again, and that one alone', () => {
    const both = show(refuse('Alice'), refuse('Bruno'));
    expect(selectRefusalsStillToRetry(both, 'punch:Alice')).toEqual(show(refuse('Bruno')));
    expect(selectRefusalsStillToRetry(show(refuse('Alice')), 'punch:Alice')).toBeNull();
  });

  it('keeps the refund of a runner while his password is sent', () => {
    const refund = show(refuse('Bob', LOST, 'registration:1'));
    expect(selectRefusalsStillToRetry(refund, 'password:bob')).toEqual(refund);
  });

  it('leaves out a refusal no new try would change, even beside a lost one', () => {
    const [lost, final] = [refuse('Bob'), refuse('Alice', ALREADY_PUNCHED)];
    expect(selectRefusalsStillToRetry(show(lost, final), 'punch:Carl')).toEqual(show(lost));
    expect(selectRefusalsStillToRetry(show(lost, final), 'punch:Bob')).toBeNull();
  });

  it('leaves out a failure that names nobody', () => {
    expect(selectRefusalsStillToRetry(ORGANISER_SIGN_OUT_FAILURE, 'punch:Bruno')).toBeNull();
    expect(selectRefusalsStillToRetry(null, 'punch:Bruno')).toBeNull();
  });
});
